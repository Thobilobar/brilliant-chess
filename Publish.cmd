@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js from https://nodejs.org first. & pause & exit /b 1)
where git >nul 2>nul || (echo Install Git from https://git-scm.com first. & pause & exit /b 1)
rem One line on purpose: the update may replace this file while it runs.
node tools\publish.mjs %* & pause & exit /b
