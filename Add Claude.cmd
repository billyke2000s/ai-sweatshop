@echo off
title Add Claude Code
cd /d "%~dp0"
set "PATH=%USERPROFILE%\.local\bin;%PATH%"
where claude >nul 2>nul && goto signin
echo.
echo   This downloads Claude Code from Anthropic (claude.ai/install.ps1) and installs it for you only.
echo   Close this window if you do not want that. Otherwise:
echo.
pause
powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://claude.ai/install.ps1 | iex"
where claude >nul 2>nul && goto signin
echo.
echo   It did not install. Anthropic's own steps are at https://code.claude.com/docs/en/setup
pause
exit /b 1
:signin
echo.
echo   Next, Claude Code opens. Sign in with your Claude account, then type /exit and press Enter.
echo.
pause
claude
echo.
echo   Done. The office will notice Claude by itself.
pause
