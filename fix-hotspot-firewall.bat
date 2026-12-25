@echo off
title Allow Deal or No Deal Hotspot in Windows Firewall
echo ============================================================
echo   DEAL OR NO DEAL - HOTSPOT FIREWALL FIX (Port 3000)
echo ============================================================
echo.
echo Adding Windows Firewall rule to allow student phones/laptops
echo to connect to your Mobile Hotspot on TCP Port 3000...
echo (Right-click this file and choose "Run as administrator" if prompted)
echo.
netsh advfirewall firewall delete rule name="DealOrNoDeal Hotspot Port 3000" >nul 2>nul
netsh advfirewall firewall delete rule name="DealOrNoDeal Hotspot Discovery UDP 41234" >nul 2>nul
netsh advfirewall firewall add rule name="DealOrNoDeal Hotspot Port 3000" dir=in action=allow protocol=TCP localport=3000 profile=any
netsh advfirewall firewall add rule name="DealOrNoDeal Hotspot Discovery UDP 41234" dir=in action=allow protocol=UDP localport=41234 profile=any
if %errorlevel% equ 0 (
  echo.
  echo [OK] Firewall rule added! Student devices on your Hotspot can now connect.
) else (
  echo.
  echo [!] Please right-click fix-hotspot-firewall.bat and select "Run as administrator".
)
echo.
pause
