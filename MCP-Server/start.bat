@echo off
title Course Knowledge MCP — Local Server
color 0A

echo.
echo  ============================================
echo   Course Knowledge MCP  ^|  Local Server
echo  ============================================
echo.
echo  Starting server on http://localhost:3456
echo  Close this window to stop the server.
echo.

cd /d "%~dp0"

:: Install dependencies if node_modules is missing (first run only)
if not exist "node_modules" (
  echo  Installing dependencies ^(first run only^)...
  npm install --silent
  echo  Done.
  echo.
)

:: Open browser after 2-second delay (runs in background, auto-closes)
start "" cmd /c "timeout /t 2 /nobreak >nul && start http://localhost:3456"

:: Start the server in foreground so logs are visible in this window
npm run dev
