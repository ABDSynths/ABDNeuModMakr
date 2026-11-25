# Win32 / UI Automation glue shared by the scripts that drive the SFPACK GUI
# (pack_encrypted.ps1, unpack_with_original.ps1). Dot-source this file.
#
# The app's UIA providers do not support Invoke/Expand and its modal loops swallow
# keystrokes, so interaction goes through window messages:
#   BM_CLICK   0x00F5  press a button
#   WM_CHAR    0x0102  type one character into an edit control
#   WM_COMMAND 0x0111  run a frame command by id (toolbar/menu)
#   WM_CLOSE   0x0010  close a dialog
# PostMessage, never SendMessage: a synchronous send blocks on the modal loop.
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public class SFX {
  [DllImport("user32.dll")] public static extern IntPtr PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
}
'@

$WM_COMMAND = 0x0111
$WM_CHAR = 0x0102
$WM_CLOSE = 0x0010
$BM_CLICK = 0x00F5
$CMD_GO = 1004        # toolbar "Go!" (its caption flips to "Stop!" while busy)
$CMD_PREFS = 1005     # toolbar "Preferences"
$SFX_DIR = $PSScriptRoot

function Get-AppWindows([int]$procId) {
    $root = [System.Windows.Automation.AutomationElement]::RootElement
    $cond = New-Object System.Windows.Automation.PropertyCondition(
        [System.Windows.Automation.AutomationElement]::ProcessIdProperty, $procId)
    return $root.FindAll([System.Windows.Automation.TreeScope]::Children, $cond)
}

function Get-MainWindow([int]$procId) {
    foreach ($w in Get-AppWindows $procId) {
        if ($w.Current.ClassName -eq 'SFPack') { return $w }
    }
    return $null
}

# Kill leftovers, launch SFPACK.EXE with `arguments` in `workDir` and wait for
# the main window, dismissing the startup box that otherwise owns the thread.
# Returns @{ Process; Frame }; throws if the window never appears.
function Start-SFPack([string[]]$arguments, [string]$workDir, [int]$seconds = 30) {
    Get-Process -Name SFPACK -ErrorAction SilentlyContinue | Stop-Process -Force
    Start-Sleep -Milliseconds 400
    $exe = (Resolve-Path (Join-Path $SFX_DIR '..\bin\SFPACK.EXE')).Path
    $proc = Start-Process -FilePath $exe -ArgumentList $arguments `
        -WorkingDirectory $workDir -PassThru
    for ($i = 0; $i -lt $seconds * 4; $i++) {
        Start-Sleep -Milliseconds 250
        if (-not (Get-Process -Id $proc.Id -ErrorAction SilentlyContinue)) {
            throw "SFPACK exited before its window appeared"
        }
        [void](Close-Modal $proc.Id)
        $frame = Get-MainWindow $proc.Id
        if ($frame) { return @{ Process = $proc; Frame = $frame } }
    }
    throw "main window never appeared"
}

# Wait until every path exists and its size has stopped changing, so the caller
# can kill the app without truncating the file it just wrote (the outputs appear
# as soon as their header is written). Returns the paths that exist.
function Wait-Outputs([string[]]$paths, [int]$seconds = 60) {
    $deadline = (Get-Date).AddSeconds($seconds)
    $prev = ""
    while ((Get-Date) -lt $deadline) {
        Start-Sleep -Milliseconds 500
        $sizes = @($paths | ForEach-Object {
            if (Test-Path $_) { (Get-Item $_).Length } else { -1 }
        }) -join ","
        if ($sizes -eq $prev -and $sizes -notmatch '(^|,)-1(,|$)') { break }
        $prev = $sizes
    }
    return @($paths | Where-Object { Test-Path $_ })
}

function Find-Child($root, [string]$name, [string]$type = '') {
    $cond = New-Object System.Windows.Automation.PropertyCondition(
        [System.Windows.Automation.AutomationElement]::NameProperty, $name)
    foreach ($e in $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $cond)) {
        if ($type -eq '' -or $e.Current.ControlType.ProgrammaticName -eq "ControlType.$type") { return $e }
    }
    return $null
}

function Wait-Child($root, [string]$name, [string]$type = '', [int]$seconds = 10) {
    for ($i = 0; $i -lt $seconds * 4; $i++) {
        $e = Find-Child $root $name $type
        if ($e) { return $e }
        Start-Sleep -Milliseconds 250
    }
    return $null
}

function Click-Button($button) {
    if (-not $button) { throw "button not found" }
    [void][SFX]::PostMessage([IntPtr]$button.Current.NativeWindowHandle, $BM_CLICK, [IntPtr]::Zero, [IntPtr]::Zero)
}

function Send-Command($frame, [int]$id) {
    [void][SFX]::PostMessage([IntPtr]$frame.Current.NativeWindowHandle, $WM_COMMAND, [IntPtr]$id, [IntPtr]::Zero)
}

function Send-Chars($edit, [string]$text) {
    foreach ($ch in $text.ToCharArray()) {
        [void][SFX]::PostMessage([IntPtr]$edit.Current.NativeWindowHandle, $WM_CHAR, [IntPtr][int]$ch, [IntPtr]::Zero)
    }
}

# Wait for the "Enter Password" box, fill "Password:" (edit id 1014) and click OK.
# Returns $true once the box is gone; $false if it never showed up or never closed.
function Send-Password($frame, [string]$password, [int]$seconds = 15) {
    $dlg = Wait-Child $frame 'Enter Password' 'Window' $seconds
    if (-not $dlg) { return $false }
    # The box is created before it accepts input: typing into it the instant it is
    # found makes the 1999 app close without unpacking anything. A second of
    # settle is enough in practice.
    Start-Sleep -Milliseconds 1200
    $edit = Find-Child $dlg 'Password:' 'Edit'
    if (-not $edit) { throw "password edit not found" }
    Send-Chars $edit $password
    Start-Sleep -Milliseconds 300
    Click-Button (Find-Child $dlg 'OK' 'Button')
    for ($i = 0; $i -lt 8; $i++) {
        Start-Sleep -Milliseconds 250
        if (-not (Find-Child $frame 'Enter Password' 'Window')) { return $true }
    }
    return $false
}

# Close the "#32770" message box the app shows before it is usable (the shell
# extension registration warning). Returns $true if one was closed.
function Close-Modal([int]$procId) {
    foreach ($w in Get-AppWindows $procId) {
        if ($w.Current.ClassName -eq '#32770') {
            [void][SFX]::PostMessage([IntPtr]$w.Current.NativeWindowHandle, $WM_CLOSE, [IntPtr]::Zero, [IntPtr]::Zero)
            Start-Sleep -Milliseconds 600
            return $true
        }
    }
    return $false
}
