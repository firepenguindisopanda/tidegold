@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is needed to run this site. Install it from https://nodejs.org and try again.
  pause
  exit /b 1
)
if not exist node_modules (
  echo First run: installing packages, this takes a minute...
  call npm install
  if errorlevel 1 (
    pause
    exit /b 1
  )
)
echo Serving the TideGold site at http://localhost:5190  (close this window to stop)
start "" http://localhost:5190
call npm run dev
