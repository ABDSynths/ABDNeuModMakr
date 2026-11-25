@echo off
title ABDSynths NEURON MODELmaker — Local AI Companion Bridge
color 0b

echo ========================================================
echo   ABDSynths NEURON MODELmaker — Local AI Companion Bridge
echo ========================================================
echo.

set "PY_CMD="
python --version >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    set "PY_CMD=python"
) else (
    py -3 --version >nul 2>&1
    if %ERRORLEVEL% EQU 0 (
        set "PY_CMD=py -3"
    )
)

if not defined PY_CMD (
    echo [ERROR] Python 3.10+ no esta instalado o solo existe el alias stub de Microsoft Store.
    echo Por favor instala Python 3.10+ desde python.org ^(marca "Add python.exe to PATH"^) y vuelve a intentarlo.
    pause
    exit /b 1
)

echo Iniciando servidor de aceleracion local en http://127.0.0.1:7860 ...
echo.
%PY_CMD% "%~dp0server.py" %*

if %ERRORLEVEL% neq 0 (
    echo.
    echo El servidor finalizo con codigo %ERRORLEVEL%.
    pause
)
