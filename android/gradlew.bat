@echo off
setlocal
cd /d "%~dp0"
if not exist ".gradle-bootstrap\gradle-8.11.1\bin\gradle.bat" powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0bootstrap-gradle.ps1"
if errorlevel 1 exit /b 1
call ".gradle-bootstrap\gradle-8.11.1\bin\gradle.bat" %*
