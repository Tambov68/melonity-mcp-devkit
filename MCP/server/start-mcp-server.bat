@echo off
node "%~dp0dist\index.js" --no-bridge %*
exit /b %errorlevel%
