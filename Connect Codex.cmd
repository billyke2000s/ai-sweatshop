@echo off
setlocal
title Connect Codex
cd /d "%~dp0"
call :find
if defined CL goto signin
echo.
echo   Codex is not on this PC yet. Get it from OpenAI at https://developers.openai.com/codex, then run this again.
pause
exit /b 1
:signin
echo.
echo   Found Codex: %CL%
echo   Checking whether you are signed in...
call "%CL%" login status >nul 2>nul
if not errorlevel 1 goto ready
echo.
echo   You are not signed in yet. Your web browser will open.
echo   Sign in there with your ChatGPT account, then come back to this window.
echo.
pause
call "%CL%" login
call "%CL%" login status >nul 2>nul
if not errorlevel 1 goto ready
echo.
echo   Still not signed in. Run this again to have another go.
echo   Codex signs in with your ChatGPT account.
echo.
pause
exit /b 1
:ready
echo.
echo   Codex is connected. Go back to the office, it notices by itself within a few seconds.
echo.
pause
exit /b 0
:find
set "CL="
for %%F in ("%APPDATA%\npm\codex.cmd" "%USERPROFILE%\.local\bin\codex.exe" "%USERPROFILE%\.codex\bin\codex.exe") do if not defined CL if exist "%%~F" set "CL=%%~F"
if not defined CL for /f "delims=" %%P in ('where codex 2^>nul') do if not defined CL set "CL=%%P"
exit /b 0
