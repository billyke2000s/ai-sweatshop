@echo off
setlocal
title Connect Claude
cd /d "%~dp0"
call :find
if defined CL goto signin
echo.
echo   Claude Code is not on this PC yet. It is a free download from Anthropic and goes in your own user folder.
echo   This runs their installer from https://claude.ai/install.ps1
echo   Close this window if you do not want that. Otherwise:
echo.
pause
echo   Downloading. This can take a few minutes and shows nothing while it works...
powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://claude.ai/install.ps1 | iex"
call :find
if defined CL goto signin
echo.
echo   It did not install. Anthropic's own steps are at https://code.claude.com/docs/en/setup
pause
exit /b 1
:signin
echo.
echo   Found Claude: %CL%
echo   Checking whether you are signed in...
call "%CL%" auth status >nul 2>nul
if not errorlevel 1 goto ready
echo.
echo   You are not signed in yet. Your web browser will open.
echo   Sign in there with your Claude account, then come back to this window.
echo.
pause
call "%CL%" auth login
call "%CL%" auth status >nul 2>nul
if not errorlevel 1 goto ready
echo.
echo   Still not signed in. Run this again to have another go.
echo   Claude Code needs a paid Claude plan (Pro or Max). The free plan does not include it.
echo.
pause
exit /b 1
:ready
echo.
echo   Claude is connected. Go back to the office, it notices by itself within a few seconds.
echo.
pause
exit /b 0
:find
set "CL="
for %%F in ("%USERPROFILE%\.local\bin\claude.exe" "%APPDATA%\npm\claude.cmd" "%LOCALAPPDATA%\Microsoft\WinGet\Links\claude.exe") do if not defined CL if exist "%%~F" set "CL=%%~F"
if not defined CL for /f "delims=" %%D in ('dir /b /ad /o:d "%APPDATA%\Claude\claude-code" 2^>nul') do if exist "%APPDATA%\Claude\claude-code\%%D\claude.exe" set "CL=%APPDATA%\Claude\claude-code\%%D\claude.exe"
exit /b 0
