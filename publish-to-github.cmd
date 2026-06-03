@echo off
setlocal

cd /d "%~dp0"
powershell -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%cd%\publish-to-github.ps1"

if errorlevel 1 (
  echo.
  echo GitHub publish failed.
  pause
  exit /b 1
)

echo.
echo GitHub publish finished.
pause
