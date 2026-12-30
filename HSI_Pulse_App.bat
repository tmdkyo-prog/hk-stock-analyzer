@echo off
cd /d "%~dp0"
if exist "C:\Users\User\AppData\Local\Python\bin\pythonw.exe" (
    start "" "C:\Users\User\AppData\Local\Python\bin\pythonw.exe" server.py --open-app
) else (
    start "" pythonw server.py --open-app
)
exit
