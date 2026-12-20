@echo off
rem Double-click to open the TideGold website on this computer. Close this window to stop it.
title TideGold website
cd /d "%~dp0"

where npm >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Get it from https://nodejs.org and run this file again.
  pause
  exit /b 1
)

if not exist node_modules (
  echo First run: installing what the site needs. This can take a minute.
  call npm ci
  if errorlevel 1 (
    echo The install failed. See the message above.
    pause
    exit /b 1
  )
)

call npm run dev -- --open
echo.
echo The website has stopped. If it says port 5190 is in use, it is already running: http://localhost:5190
pause
