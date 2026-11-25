@echo off
setlocal
if exist "%~dp0dist-cli\nmm.bundle.mjs" (
  node "%~dp0dist-cli\nmm.bundle.mjs" %*
) else (
  call npx tsx "%~dp0cli\main.ts" %*
)
exit /b %ERRORLEVEL%
