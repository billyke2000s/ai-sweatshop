@echo off
title Obskyra Studio: test mouse
cd /d "%~dp0mouse"
echo This fetches the hidden browser tool that lets your staff test things with a mouse of their own. About 20 MB, once.
echo.
where npm >nul 2>nul || (
  echo Node.js is needed. Get it free from https://nodejs.org/ and run this again.
  pause
  exit /b 1
)
set PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
call npm ci --no-fund --no-audit || goto bad
echo.
echo Done. Close the office when nobody is working, then open Start.cmd again.
pause
exit /b 0
:bad
echo.
echo That did not work. Check you are online and run this again.
pause
exit /b 1
