@echo off
title Deal or No Deal - Academic Edition Server
cd /d "%~dp0"

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [ERROR] Node.js is not installed.
  echo Download and install Node.js LTS from https://nodejs.org
  pause
  exit /b 1
)

if not exist "node_modules\ws" (
  echo Installing required packages...
  call npm install
  if %errorlevel% neq 0 (
    echo [ERROR] Failed to install dependencies.
    pause
    exit /b 1
  )
)

echo Starting Deal or No Deal server...
node server.js
pause
