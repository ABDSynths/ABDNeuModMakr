' SFPack COM automation harness (runs the original 1999 binary headlessly).
' Usage: cscript //nologo sfpack_automation.vbs <pack|unpack> <in> <out> [fast|normal|maximum]
Option Explicit

Dim args, mode, inFile, outFile, level, eng, obj, rc
Set args = WScript.Arguments
If args.Count < 3 Then
  WScript.Echo "usage: sfpack_automation.vbs <pack|unpack> <in> <out> [fast|normal|maximum]"
  WScript.Quit 2
End If

mode = LCase(args(0))
inFile = args(1)
outFile = args(2)
level = "maximum"
If args.Count > 3 Then level = LCase(args(3))

Set eng = CreateObject("SFPack.Engine")
If Err.Number <> 0 Then
  WScript.Echo "COM create failed: " & Err.Description
  WScript.Quit 3
End If

If mode = "pack" Then
  Set obj = eng.OpenSF2(inFile)
  If obj Is Nothing Then
    WScript.Echo "OpenSF2 failed, error=" & eng.Error & " (" & eng.ErrorStr & ")"
    WScript.Quit 4
  End If
  Dim t
  Select Case level
    Case "fast": t = 0
    Case "normal": t = 1
    Case Else: t = 2
  End Select
  rc = obj.Pack(outFile, t)
  WScript.Echo "pack rc=" & rc & " error=" & obj.Error & " (" & obj.ErrorStr & ")"
  If rc = 0 Then
    WScript.Quit 0
  Else
    WScript.Quit 5
  End If
Else
  Set obj = eng.OpenSFPack(inFile)
  If obj Is Nothing Then
    WScript.Echo "OpenSFPack failed, error=" & eng.Error & " (" & eng.ErrorStr & ")"
    WScript.Quit 4
  End If
  WScript.Echo "version=" & obj.VersionMajor & "." & obj.VersionMinor
  WScript.Echo "origSize=" & obj.OriginalSize
  WScript.Echo "sampleCount=" & obj.SampleCount
  WScript.Echo "hasText=" & obj.HasText & " hasLicense=" & obj.HasLicense & " encrypted=" & obj.IsEncrypted
  rc = obj.Inflate(outFile)
  WScript.Echo "inflate rc=" & rc & " error=" & obj.Error & " (" & obj.ErrorStr & ")"
  If rc = 0 Then
    WScript.Quit 0
  Else
    WScript.Quit 5
  End If
End If
