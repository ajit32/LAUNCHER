@echo off
title Antigravity Creator Launcher
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Node.js is required to run this launcher. Please install Node.js from https://nodejs.org/
    pause
    exit /b 1
)

echo Starting Antigravity Creator Launcher on http://127.0.0.1:4848 ...
start "" /min cmd /c "node server.js"

timeout /t 1 /nobreak >nul

set "EDGE_PATH=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not exist "%EDGE_PATH%" set "EDGE_PATH=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"

if exist "%EDGE_PATH%" (
    start "" "%EDGE_PATH%" --app=http://127.0.0.1:4848 --window-size=1280,820
) else (
    start "" "http://127.0.0.1:4848"
)
exit /b 0
