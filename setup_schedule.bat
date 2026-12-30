@echo off
chcp 65001 >nul
echo ======================================================
echo  HSI Pulse AI - 安裝每日收市自動更新排程 (16:35)
echo ======================================================
echo 將於每個星期一至五 16:35 自動執行 run_daily.bat
echo.
set "TASK_NAME=HSI_Pulse_AI_Daily"
set "BAT_PATH=%~dp0run_daily.bat"

schtasks /Create /F /SC WEEKLY /D MON,TUE,WED,THU,FRI /ST 16:35 /TN "%TASK_NAME%" /TR "\"%BAT_PATH%\""

if %ERRORLEVEL% EQU 0 (
    echo.
    echo [完成] 已成功建立 Windows 排程任務：%TASK_NAME%
    echo 如日後想取消，可執行：schtasks /Delete /F /TN "%TASK_NAME%"
) else (
    echo.
    echo [失敗] 請嘗試以「系統管理員身分」執行呢個檔案。
)
echo.
pause
