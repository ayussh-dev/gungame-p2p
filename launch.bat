@echo off
title GunGame P2P Launcher
cd /d "%~dp0"

echo ============================================
echo  🎯 GunGame P2P - Browser Tactical Shooter
echo ============================================
echo.

REM Check for Node.js
node --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Node.js not found!
    echo Please install Node.js 18+ from https://nodejs.org/
    echo.
    pause
    exit /b 1
)

echo ✅ Node.js found
echo.

REM Install dependencies if needed
if not exist "signaling-server\node_modules" (
    echo 📦 Installing signaling server dependencies...
    cd signaling-server
    npm install
    if errorlevel 1 (
        echo ❌ Failed to install dependencies
        pause
        exit /b 1
    )
    cd ..
    echo ✅ Dependencies installed
    echo.
)

echo 🚀 Starting servers...
echo.

REM Start signaling server in new window
start "GunGame Signaling Server" cmd /k "cd /d "%~dp0\signaling-server" && node server.js"

REM Wait a moment
timeout /t 2 /nobreak >nul

REM Start web server and open browser
start "GunGame Web Server" cmd /k "cd /d "%~dp0" && python run.py"

echo ✅ Launched! Check the two new windows.
echo.
echo 🎮 Game will open at: http://localhost:3000
echo 📡 Signaling at:    ws://localhost:3001
echo.
echo Share the link with friends on your network!
echo Press any key to close this launcher...
pause >nul