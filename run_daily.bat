@echo off
chcp 65001 >nul
cd /d "%~dp0"
if exist "C:\Users\User\AppData\Local\Python\bin\python.exe" (
    set "PY=C:\Users\User\AppData\Local\Python\bin\python.exe"
) else (
    set "PY=python"
)
"%PY%" fetch_yahoo.py --mode smallcap
if %ERRORLEVEL% EQU 0 (
    "%PY%" notify_telegram.py
)
