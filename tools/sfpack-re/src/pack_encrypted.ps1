# Create an encrypted .sfpack with the original SFPACK.EXE.
#
#   powershell -File src/pack_encrypted.ps1 -Folder out/enc -Password sfpack-re
#
# The GUI is driven with Win32 messages only (no focus, no keystroke injection):
#   * the "Could not register the shell extension!" box is closed with WM_CLOSE
#   * the startup About panel with BM_CLICK on its OK button
#   * toolbar items / menu commands with WM_COMMAND to the frame (ids 1004 = Go!,
#     1005 = Preferences)
#   * Preferences -> Compression tab -> "Encrypt SFPack Files" (id 1012)
#   * the password box with WM_CHAR per character (id 1014) and BM_CLICK on OK
param(
    [string]$Folder = 'out/enc',
    [string]$InputFile = 't_ramp.sf2',
    [string]$Password = 'sfpack-re'
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'gui_helpers.ps1')

function Dismiss-StartupBoxes($procId, $frame, [int]$seconds = 12) {
    for ($i = 0; $i -lt $seconds * 4; $i++) {
        [void](Close-Modal $procId)
        $about = Find-Child $frame 'About SFPack' 'Window'
        if (-not $about) { return }
        Click-Button (Find-Child $about 'OK' 'Button')
        Start-Sleep -Milliseconds 300
    }
}

# --- launch ---------------------------------------------------------------
$dir = (Resolve-Path $Folder).Path
$sf2 = Join-Path $dir $InputFile
$out = [IO.Path]::ChangeExtension($sf2, '.sfpack')
if (-not (Test-Path $sf2)) { throw "missing input $sf2" }
if (Test-Path $out) { Remove-Item $out -Force }

$app = Start-SFPack @($sf2) $dir
$proc = $app.Process
$frame = $app.Frame
Dismiss-StartupBoxes $proc.Id $frame

# --- enable encryption in Preferences -> Compression -----------------------
Send-Command $frame $CMD_PREFS
$prefs = Wait-Child $frame 'Preferences' 'Window' 10
if (-not $prefs) { throw "Preferences dialog did not open" }
$tab = Find-Child $prefs 'Compression' 'TabItem'
if (-not $tab) { throw "Compression tab not found" }
$tab.GetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern).Select()
Start-Sleep -Milliseconds 500

$enc = Wait-Child $prefs 'Encrypt SFPack Files' 'CheckBox' 5
if (-not $enc) { throw "Encrypt checkbox not found" }
$state = $enc.GetCurrentPattern([System.Windows.Automation.TogglePattern]::Pattern).Current.ToggleState
if ($state -ne [System.Windows.Automation.ToggleState]::On) {
    try { $enc.GetCurrentPattern([System.Windows.Automation.TogglePattern]::Pattern).Toggle() }
    catch { Click-Button $enc }
    Start-Sleep -Milliseconds 300
}
$state = (Find-Child $prefs 'Encrypt SFPack Files' 'CheckBox').GetCurrentPattern(
    [System.Windows.Automation.TogglePattern]::Pattern).Current.ToggleState
if ($state -ne [System.Windows.Automation.ToggleState]::On) { throw "could not enable encryption" }

Click-Button (Find-Child $prefs 'Aceptar' 'Button')
Start-Sleep -Milliseconds 800

# --- Go! -> password box ---------------------------------------------------
Send-Command $frame $CMD_GO
if (-not (Send-Password $frame $Password 15)) { throw "password dialog did not appear" }

[void](Wait-Outputs @($out) 20)
Get-Process -Id $proc.Id -ErrorAction SilentlyContinue | Stop-Process -Force

if (-not (Test-Path $out)) { throw "no output produced" }
"wrote $out ($((Get-Item $out).Length) bytes) with password '$Password'"
