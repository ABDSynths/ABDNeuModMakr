# Unpack .sfpack archives with the original 1999 binary (GUI only; its COM
# server needs a registry entry we cannot write without elevation).
#
# 1. SFPACK.EXE /a <files>   adds the archives to the list
# 2. the app always pops "Could not register the shell extension!" -> dismiss
#    it with WM_CLOSE, otherwise every command is swallowed by the modal
# 3. encrypted archives show the "Enter Password" box as soon as they are
#    added: type -Password (the shared Send-Password)
# 4. Go! (WM_COMMAND 1004, as the pack script does); no focus or keystrokes
# 5. poll for the .sf2 outputs
#
# Usage: copy the archives into a folder, then
#   powershell -File src/unpack_with_original.ps1 -Folder out/gui
param(
    [string]$Folder = "out/gui",
    [string]$Password = "",
    [int]$TimeoutSeconds = 120
)

$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot "gui_helpers.ps1")
$dir = (Resolve-Path $Folder).Path
$files = @(Get-ChildItem -Path $dir -Filter *.sfpack | ForEach-Object { $_.FullName })
if ($files.Count -eq 0) { throw "no .sfpack in $dir" }
# drop leftovers so the poll below cannot see a previous run
$files | ForEach-Object {
    $out = Join-Path $dir ([System.IO.Path]::GetFileNameWithoutExtension($_) + ".sf2")
    if (Test-Path $out) { Remove-Item $out -Force }
}
"archives: $($files.Count)"

$app = Start-SFPack (@("/a") + $files) $dir
$proc = $app.Process
$frame = $app.Frame
"started pid $($proc.Id)"

# password box for encrypted archives (it is already open at this point)
$passwordSent = $false
if ($Password) { $passwordSent = Send-Password $frame $Password 5 }

# Go! (the box can swallow it, so it is sent again once the box is gone)
Send-Command $frame $CMD_GO
if ($Password) {
    if (-not $passwordSent) { $passwordSent = Send-Password $frame $Password 5 }
    if ($passwordSent) { Send-Command $frame $CMD_GO; "sent password" }
    else { "password dialog missing or not accepted" }
}

# wait for the outputs
$expected = $files | ForEach-Object {
    Join-Path $dir ([System.IO.Path]::GetFileNameWithoutExtension($_) + ".sf2")
}
[void](Wait-Outputs $expected $TimeoutSeconds)

Get-Process -Id $proc.Id -ErrorAction SilentlyContinue | Stop-Process -Force
foreach ($e in $expected) {
    if (Test-Path $e) { "OK   $e ($((Get-Item $e).Length) bytes)" }
    else { "MISS $e" }
}
