@echo off
chcp 65001 >nul
echo ============================================
echo  HSI Pulse AI - Yahoo Finance 港股數據更新
echo ============================================
cd /d "%~dp0"
if exist "C:\Users\User\AppData\Local\Python\bin\python.exe" (
    "C:\Users\User\AppData\Local\Python\bin\python.exe" fetch_yahoo.py
) else (
    python fetch_yahoo.py
)
echo.
pause
