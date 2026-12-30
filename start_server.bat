@echo off
chcp 65001 >nul
echo ====================================================
echo  HSI Pulse AI - 啟動網頁自動同步伺服器 (localhost:8787)
echo ====================================================
cd /d "%~dp0"
start "" "http://localhost:8787"
if exist "C:\Users\User\AppData\Local\Python\bin\python.exe" (
    "C:\Users\User\AppData\Local\Python\bin\python.exe" server.py
) else (
    python server.py
)
pause
