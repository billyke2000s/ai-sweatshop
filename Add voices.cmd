@echo off
title Obskyra Studio: voices
cd /d "%~dp0"
echo This fetches the free voice your staff use for lines they make up on the spot. About 500 MB, once.
echo It runs on this PC. Nothing anybody says is sent anywhere.
echo.
set PY=
where py >nul 2>nul && set PY=py -3
if not defined PY (where python >nul 2>nul && set PY=python)
if not defined PY (
  echo Python is needed. Get it free from https://www.python.org/downloads/ and tick "Add python.exe to PATH".
  pause
  exit /b 1
)
if not exist voice mkdir voice
%PY% -m venv --clear voice\env || goto bad
voice\env\Scripts\python.exe -m pip install --quiet --disable-pip-version-check kokoro-onnx==0.7.0 || goto bad
set FROM=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.1
if not exist voice\voices-v1.0.bin (curl -fL -o voice\part.tmp %FROM%/voices-v1.0.bin && move /y voice\part.tmp voice\voices-v1.0.bin >nul || goto bad)
if not exist voice\kokoro-v1.0.onnx (curl -fL -o voice\part.tmp %FROM%/kokoro-v1.0.onnx && move /y voice\part.tmp voice\kokoro-v1.0.onnx >nul || goto bad)
echo {"text":"Hello boss.","voice":"bm_george"}| voice\env\Scripts\python.exe -I voice.py | findstr /c:"pcm" >nul || goto bad
echo.
echo The voices work. Refresh the office page.
pause
exit /b 0
:bad
echo.
echo That did not work. The recorded lines still play, and the browser reads out the rest.
pause
exit /b 1
