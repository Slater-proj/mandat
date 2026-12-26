@echo off
rem Starts MANDAT on Windows without Docker. Double-click this file.
chcp 65001 >nul
title MANDAT
cd /d "%~dp0"
set "NODE=node"
if exist "%~dp0node.exe" set "NODE=%~dp0node.exe"
if "%NODE%"=="node" (
  where node >nul 2>nul
  if errorlevel 1 goto missing
)
"%NODE%" scripts\start.mjs %*
if errorlevel 1 goto failed
exit /b 0

:missing
echo.
echo   Node.js est introuvable. MANDAT en a besoin (version 22 ou plus).
echo   1. Installez la version LTS depuis https://nodejs.org
echo      ou tapez : winget install OpenJS.NodeJS.LTS
echo   2. Relancez ce fichier.
echo.
echo   Node.js was not found. MANDAT needs it (version 22 or newer).
echo   1. Install the LTS version from https://nodejs.org
echo      or type: winget install OpenJS.NodeJS.LTS
echo   2. Start this file again.
echo.
pause
exit /b 1

:failed
echo.
echo   MANDAT s'est arrete sur une erreur, affichee ci-dessus.
echo   MANDAT stopped on an error, shown above.
echo.
if not "%CI%"=="true" pause
exit /b 1
