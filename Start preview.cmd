@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js from https://nodejs.org first. & pause & exit /b)
start "" http://localhost:8080
node tools\serve.mjs 8080
pause
