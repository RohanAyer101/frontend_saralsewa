@echo off
setlocal EnableExtensions
cd /d "%~dp0"

echo ============================================
echo   Saral Sewa - Project Setup
echo ============================================

where node >nul 2>nul
if errorlevel 1 goto :no_node
where npm >nul 2>nul
if errorlevel 1 goto :no_npm

for /f "tokens=1 delims=." %%v in ('node -p "process.versions.node"') do set "NODE_MAJOR=%%v"
for /f "delims=" %%v in ('node -v') do set "NODE_VER=%%v"
if not defined NODE_MAJOR goto :old_node
if %NODE_MAJOR% LSS 20 goto :old_node

echo [1/4] Preparing environment files...
if not exist "server\.env" (
  copy /Y "server\.env.example" "server\.env" >nul
  echo   Created server\.env from server\.env.example
) else (
  echo   Keeping existing server\.env
)
if not exist "Frontend\.env" (
  if exist "Frontend\.env.example" (
    copy /Y "Frontend\.env.example" "Frontend\.env" >nul
    echo   Created Frontend\.env from Frontend\.env.example
  )
) else (
  echo   Keeping existing Frontend\.env
)

set "NEEDS_SEED=0"
if not exist "server\prisma\dev.db" set "NEEDS_SEED=1"

echo [2/4] Installing backend dependencies...
pushd "server"
call npm install --no-audit --no-fund
if errorlevel 1 goto :backend_install_failed

echo [3/4] Preparing backend database...
if exist "node_modules\.prisma\client\index.js" (
  echo   Prisma client already generated - skipping generate.
) else (
  call npx prisma generate
  if errorlevel 1 goto :backend_db_failed
)
call npx prisma migrate deploy
if errorlevel 1 goto :backend_db_failed
if "%NEEDS_SEED%"=="1" goto :seed_db
echo   Database already exists - skipping seed to preserve your data.
goto :install_frontend

:seed_db
echo   Seeding new database with demo data...
call npm run db:seed
if errorlevel 1 goto :backend_db_failed

:install_frontend
popd
echo [4/4] Installing frontend dependencies...
pushd "Frontend"
call npm install --no-audit --no-fund
if errorlevel 1 goto :frontend_install_failed
popd

echo.
echo Setup complete. Run run.bat (Windows) or ./run.sh (macOS/Linux/Git Bash) to start the project.
exit /b 0

:backend_install_failed
popd
echo ERROR: Backend dependency installation failed.
exit /b 1

:backend_db_failed
popd
echo ERROR: Backend database setup failed.
exit /b 1

:frontend_install_failed
popd
echo ERROR: Frontend dependency installation failed.
exit /b 1

:no_node
echo ERROR: Node.js 20+ is required. Install it from https://nodejs.org and run setup again.
exit /b 1

:no_npm
echo ERROR: npm is required but was not found in PATH.
exit /b 1

:old_node
echo ERROR: Node.js 20+ is required (found %NODE_VER%).
exit /b 1
