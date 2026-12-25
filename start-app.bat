@echo off
title Deal or No Deal - Laptop Desktop App
cd /d "%~dp0"

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [ERROR] Node.js is not installed.
  echo Download and install Node.js LTS from https://nodejs.org
  pause
  exit /b 1
)

if not exist "node_modules\ws" (
  echo Installing server dependencies...
  call npm install
)

cd desktop
if not exist "node_modules\electron" (
  echo Installing Electron for Laptop Desktop App (first-time setup)...
  call npm install
  if %errorlevel% neq 0 (
    echo [ERROR] Failed to install Electron.
    pause
    exit /b 1
  )
)

echo Launching Deal or No Deal Desktop Application...
call npm start
