@echo off
setlocal
cd /d "%~dp0"
echo ============================================================
echo   ABDNeuModMakr - Compilacion Completa (Web + CLI)
echo ============================================================

echo [1/2] Compilando aplicacion Web y comprobando tipos...
call npm run build
if %ERRORLEVEL% NEQ 0 (
    echo [ERR] Error durante la compilacion web.
    exit /b %ERRORLEVEL%
)

echo [2/2] Compilando bundle CLI (nmm / abdneumodmakr)...
call npm run build:cli
if %ERRORLEVEL% NEQ 0 (
    echo [ERR] Error durante la compilacion del CLI.
    exit /b %ERRORLEVEL%
)

echo ============================================================
echo [OK] Compilacion completada con exito (Web en dist/ y CLI en dist-cli/).
echo ============================================================
exit /b 0
