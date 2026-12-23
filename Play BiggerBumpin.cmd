@echo off
title BiggerBumpin
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto nonode
if not exist "node_modules\ws\package.json" goto setup
if not exist "node_modules\qrcode\package.json" goto setup
:run
node server.js --open
echo.
pause
exit /b

:setup
echo Getting BiggerBumpin ready. This one time it needs the internet...
call npm install --no-audit --no-fund --loglevel=error
if errorlevel 1 goto nosetup
goto run

:nonode
echo.
echo BiggerBumpin needs Node.js, and it is not installed on this computer.
echo Get the LTS version from https://nodejs.org and install it,
echo then double-click "Play BiggerBumpin" again.
echo.
pause
exit /b 1

:nosetup
echo.
echo Setup did not finish. Connect to the internet once, then double-click "Play BiggerBumpin" again.
echo.
pause
exit /b 1
