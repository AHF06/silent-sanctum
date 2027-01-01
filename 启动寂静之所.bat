@echo off
setlocal
chcp 65001 >nul
pushd "%~dp0" || exit /b 1

where.exe node.exe >nul 2>&1
if errorlevel 1 (
  echo Node.js was not found on PATH. Install Node.js, then open this launcher again.
  popd
  pause
  exit /b 1
)

node server.js %*
set "exitCode=%errorlevel%"
popd
if not "%exitCode%"=="0" pause
exit /b %exitCode%
