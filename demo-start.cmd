@echo off
setlocal
cd /d "%~dp0"
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 24 ? 0 : 1)"
if errorlevel 1 (
  echo Install Node.js 24 from https://nodejs.org/ and reopen this file.
  pause
  exit /b 1
)
if exist ".venv\Scripts\python.exe" set "VS_PYTHON=%CD%\.venv\Scripts\python.exe"
set "VS_STORAGE=sqlite"
set "VS_MODEL="
echo Open the address printed below in your browser. Leave this window open.
node server.js
if errorlevel 1 pause
