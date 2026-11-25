@echo off
setlocal
set "GHIDRA=D:\desarrollos\tools\ghidra_12.1.4_PUBLIC"
set "ROOT=D:\desarrollos\ABDSynths\ABDNeuModMakr\tools\sfpack-re"
set "SFRE_OUT=%ROOT%\out"
"%GHIDRA%\support\analyzeHeadless.bat" "%ROOT%\out\ghidra" SFPack ^
  -import "%ROOT%\bin\SFPACK.EXE" ^
  -scriptPath "%ROOT%\src\ghidra" ^
  -postScript DumpDecomp.java ^
  -analysisTimeoutPerFile 900
exit /b %ERRORLEVEL%
