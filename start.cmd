@echo off
setlocal

cd /d "%~dp0"
set "LOG_OUT=%cd%\frontend-dev.out.log"
set "LOG_ERR=%cd%\frontend-dev.err.log"

where npm >nul 2>nul
if errorlevel 1 (
  echo Node.js / npm is not installed or not on PATH.
  pause
  exit /b 1
)

if not exist package.json (
  echo package.json is missing in this folder.
  pause
  exit /b 1
)

if not exist node_modules (
  echo Installing frontend dependencies...
  call npm install
  if errorlevel 1 (
    echo.
    echo npm install failed.
    pause
    exit /b 1
  )
)

echo.
echo Starting the restored latest EKOS frontend...
echo Preferred URL: http://localhost:3005
echo If 3005 is busy, the app will pick the next free port automatically.
echo.
if exist "%LOG_OUT%" del /f /q "%LOG_OUT%" >nul 2>nul
if exist "%LOG_ERR%" del /f /q "%LOG_ERR%" >nul 2>nul

start "EKOS ERP Frontend" cmd /k "cd /d ""%cd%"" && npm run dev 1>> ""%LOG_OUT%"" 2>> ""%LOG_ERR%"""

powershell -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%cd%\scripts\wait-and-open-dev-url.ps1" -LogPath "%LOG_OUT%" -FallbackUrl "http://localhost:3005"

echo.
echo Browser launcher finished.
echo If the browser did not open, check:
echo   %LOG_OUT%
echo   %LOG_ERR%
exit /b 0
