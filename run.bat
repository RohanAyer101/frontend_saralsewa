@echo off
setlocal EnableExtensions
cd /d "%~dp0"

if not exist "server\node_modules" goto :needs_setup
if not exist "Frontend\node_modules" goto :needs_setup
if not exist "server\.env" goto :needs_setup
if not exist "server\prisma\dev.db" goto :needs_setup
if not exist "server\node_modules\.prisma\client\index.js" goto :needs_setup

where node >nul 2>nul
if errorlevel 1 goto :no_node
where npm >nul 2>nul
if errorlevel 1 goto :no_npm

echo ============================================
echo   Saral Sewa - Starting Development Servers
echo ============================================
echo.
node "scripts\dev-utils.mjs" check-ports 4000 5173
if errorlevel 1 exit /b 1

echo Starting backend API  -^> http://localhost:4000
start "Saral Sewa API" /D "%~dp0server" cmd /k "npm run dev"

echo Starting frontend     -^> http://localhost:5173
start "Saral Sewa Web" /D "%~dp0Frontend" cmd /k "npm run dev"

echo Waiting for backend API to become ready...
node "scripts\dev-utils.mjs" wait-for-url "http://localhost:4000/api/v1/health" 60
if errorlevel 1 (
  echo WARNING: Backend did not respond within 60 seconds. Check the "Saral Sewa API" window.
)

echo Waiting for frontend dev server to become ready...
node "scripts\dev-utils.mjs" wait-for-url "http://localhost:5173" 60
if errorlevel 1 (
  echo WARNING: Frontend did not respond within 60 seconds. Check the "Saral Sewa Web" window.
)

node "scripts\dev-utils.mjs" open-browser "http://localhost:5173"
echo.
echo Backend:  http://localhost:4000 ^(Swagger: http://localhost:4000/api-docs^)
echo Frontend: http://localhost:5173
echo Close the API and Web terminal windows to stop the dev servers.
exit /b 0

:needs_setup
echo Project is not set up yet. Please run setup.bat first.
exit /b 1

:no_node
echo ERROR: Node.js 20+ is required but was not found in PATH.
exit /b 1

:no_npm
echo ERROR: npm is required but was not found in PATH.
exit /b 1
