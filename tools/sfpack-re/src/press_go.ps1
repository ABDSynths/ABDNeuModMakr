$sh = New-Object -ComObject WScript.Shell
if ($sh.AppActivate('SFPack')) {
    Start-Sleep -Milliseconds 800
    $sh.SendKeys(' ')
    Write-Output 'space sent'
} else {
    Write-Output 'no window'
}
