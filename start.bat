@echo off
setlocal
cd /d "%~dp0"
REM ============================================================
REM start.bat — Servidor de desarrollo local para ABDNeuModMakr
REM (Hartmann Neuron Model Maker Modern Web Edition)
REM ============================================================

set "PORT=8388"
set "BRIDGE_PORT=7860"
set "URL=http://localhost:%PORT%"

echo ============================================================
echo   ABDNeuModMakr — Hartmann Spectral Reconstructor
echo   Puerto Web: %PORT% ^| Puerto Bridge IA: %BRIDGE_PORT%
echo ============================================================

REM 1. Cerrar procesos anteriores en el puerto 8388
echo [1/4] Verificando puerto web %PORT%...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":%PORT%" ^| findstr "LISTENING"') do (
    echo [INFO] Cerrando proceso previo en puerto %PORT% [PID %%a]
    taskkill /F /PID %%a >nul 2>&1
)

REM 2. Comprobar / Iniciar Companion Bridge en puerto 7860
echo [2/4] Verificando Companion Bridge en puerto %BRIDGE_PORT%...
set "BRIDGE_RUNNING=0"
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":%BRIDGE_PORT%" ^| findstr "LISTENING"') do (
    set "BRIDGE_RUNNING=1"
    echo [INFO] Companion Bridge ya activo en puerto %BRIDGE_PORT% [PID %%a]
)

if "%BRIDGE_RUNNING%"=="0" (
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
    if defined PY_CMD (
        echo [INFO] Arrancando Companion Bridge en segundo plano ^(%PY_CMD%^)...
        start "ABD Neural Bridge" /min %PY_CMD% "%~dp0bridge\server.py"
    ) else (
        echo [WARN] Python 3 real no detectado ^(se ignora stub Microsoft Store^). Companion Bridge no arrancado.
    )
)

REM 3. Verificar dependencias Node / Vite locales
echo [3/4] Verificando instalacion local de Vite / node_modules...
set "VITE_CMD="
if exist "%~dp0node_modules\.bin\vite.cmd" (
    set "VITE_CMD=%~dp0node_modules\.bin\vite.cmd"
) else if exist "%~dp0..\node_modules\.bin\vite.cmd" (
    set "VITE_CMD=%~dp0..\node_modules\.bin\vite.cmd"
)
if not defined VITE_CMD (
    echo [ERROR] No se encontro node_modules\.bin\vite.cmd en el proyecto ni en el workspace.
    echo Ejecuta "npm install" o "pnpm install" antes de lanzar start.bat.
    pause
    exit /b 1
)

REM 4. Esperar a que el puerto 8388 responda antes de abrir el navegador e iniciar Vite
echo [4/4] Esperando al puerto %PORT% para abrir navegador e iniciando Vite Dev Server...
echo ============================================================
echo   Web: %URL%
echo   Bridge: http://127.0.0.1:%BRIDGE_PORT%
echo   Pulsa Ctrl+C para detener el servidor
echo ============================================================

start "" /b powershell -NoProfile -WindowStyle Hidden -Command "for ($i = 0; $i -lt 240; $i++) { try { $c = New-Object System.Net.Sockets.TcpClient('127.0.0.1', %PORT%); $c.Close(); Start-Process '%URL%'; break } catch { Start-Sleep -Milliseconds 250 } }"

call "%VITE_CMD%" --port %PORT%
if %ERRORLEVEL% NEQ 0 (
    echo.
    echo [ERROR] El servidor se ha detenido o no se pudo iniciar.
    pause
)
