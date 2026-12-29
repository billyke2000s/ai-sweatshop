@echo off
title Obskyra Studio
cd /d "%~dp0"
set PY=
where py >nul 2>nul && set PY=py -3
if not defined PY (where python >nul 2>nul && set PY=python)
if not defined PY (
  echo Python is needed. Get it free from https://www.python.org/downloads/ and tick "Add python.exe to PATH".
  pause
  exit /b 1
)
%PY% -c "import sys; sys.path.insert(0,'office-data/libs'); sys.exit(0 if sys.version_info>=(3,14) or __import__('importlib.util').util.find_spec('zstandard') else 1)" 2>nul
if errorlevel 1 (
  echo First run: fetching a small add-on so the office can read your older Codex chats...
  %PY% -m pip install --quiet --disable-pip-version-check --target office-data\libs zstandard
)
%PY% office.py %*
pause
