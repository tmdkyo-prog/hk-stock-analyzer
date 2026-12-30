@echo off
chcp 65001 >nul
echo ====================================================
echo  HSI Pulse AI - 持倉重點持續監測 (每 60 秒檢查)
echo ====================================================
cd /d "%~dp0"
if exist "C:\Users\User\AppData\Local\Python\bin\python.exe" (
    "C:\Users\User\AppData\Local\Python\bin\python.exe" monitor_holdings.py --interval 60
) else (
    python monitor_holdings.py --interval 60
)
echo.
pause
