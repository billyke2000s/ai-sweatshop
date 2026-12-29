@echo off
title Obskyra Studio: listening
cd /d "%~dp0"
echo This fetches the free listener behind the "Say it" button. About 700 MB, once.
echo It runs on this PC. Nothing you say is sent anywhere or kept.
echo.
set PY=
where py >nul 2>nul && set PY=py -3
if not defined PY (where python >nul 2>nul && set PY=python)
if not defined PY (
  echo Python is needed. Get it free from https://www.python.org/downloads/ and tick "Add python.exe to PATH".
  pause
  exit /b 1
)
if not exist voice\ears\model mkdir voice\ears\model
%PY% -m venv --clear voice\ears\env || goto bad
voice\ears\env\Scripts\python.exe -m pip install --quiet --disable-pip-version-check onnx-asr==0.13.0 onnxruntime==1.32.0 numpy || goto bad
set FROM=https://huggingface.co/istupakov/parakeet-tdt-0.6b-v2-onnx/resolve/13288b36e8b7a7e90d46f10cae60d9c5ec7b1d45
for %%f in (config.json vocab.txt decoder_joint-model.int8.onnx encoder-model.int8.onnx) do (
  if not exist voice\ears\model\%%f (curl -fL -o voice\ears\part.tmp %FROM%/%%f && move /y voice\ears\part.tmp voice\ears\model\%%f >nul || goto bad)
)
echo {"id":"test","pcm":"","end":true}| voice\ears\env\Scripts\python.exe -I ears.py | findstr /c:"text" >nul || goto bad
echo.
echo The office can hear you now. If it is open, close its black window and start it again.
if not defined OFFICE_TEST pause
exit /b 0
:bad
echo.
echo That did not work. Check the internet is on and there is 1 GB free, then try again.
if not defined OFFICE_TEST pause
exit /b 1
