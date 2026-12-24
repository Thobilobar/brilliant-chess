@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js from https://nodejs.org first. & pause & exit /b 1)
where git >nul 2>nul || (echo Install Git from https://git-scm.com first. & pause & exit /b 1)
echo Building...
node tools\build.mjs || (pause & exit /b 1)
echo Testing...
call npm test || (echo. & echo Tests failed, nothing was published. & pause & exit /b 1)
if not exist .git (echo. & echo This folder is not a Git repository yet. Follow "First time" in README.md once, then use this file. & pause & exit /b 1)
set "msg=%~1"
if "%msg%"=="" set /p msg=Describe this update: 
if "%msg%"=="" set "msg=Update"
git add -A
git commit -m "%msg%"
git push || (echo. & echo Push failed. Read the message above. & pause & exit /b 1)
echo.
echo Published. GitHub Pages needs a minute or two, then reopen the app twice.
pause
