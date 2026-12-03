@echo off
chcp 65001 >nul
title Vniim staff LK
cd /d "%~dp0"

rem 
start "Vniim staff server" /min powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1"

set "SERVER_URL=http://127.0.0.1:3001"
for /l %%i in (1,1,25) do (
  powershell -NoProfile -ExecutionPolicy Bypass -Command "try { Invoke-WebRequest -UseBasicParsing -Uri '%SERVER_URL%' -TimeoutSec 2 | Out-Null; exit 0 } catch { exit 1 }" >nul 2>nul
  if not errorlevel 1 goto server_ready
  timeout /t 1 /nobreak >nul
)
echo Сервер не ответил на %SERVER_URL%.
echo Проверьте окно сервера для текста ошибки.
pause
exit /b 1

:server_ready
start "" "%SERVER_URL%"
echo Кабинет сотрудника запущен на %SERVER_URL%
echo Node.js не требуется.
echo Остановить сервер можно закрытием его окна.
pause
