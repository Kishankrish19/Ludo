@echo off
setlocal
cd /d "%~dp0"
if not exist node_modules\tsx\package.json (
 call npm ci
 if errorlevel 1 goto failed
)
if not exist out\sw.js (
 call npm run build
 if errorlevel 1 goto failed
)
echo Open http://127.0.0.1:3000 in a browser.
call npm start
if errorlevel 1 goto failed
exit /b
:failed
echo Ludo could not start. Check the error above and README.md.
pause
exit /b 1
