@echo off
powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*hk-stock-analyzer*server.py*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }"
echo HSI Pulse AI stopped.
timeout /t 2 >nul
