@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
set "PYTHONUTF8=1"
set "PY=python"
where python >nul 2>nul || set "PY=py"
echo.
echo   Fabrication de l'aperçu (en clair, sur cet ordinateur seulement)...
%PY% outils\build_site.py famille.ged preuves apercu.html --apercu %SITE%
if errorlevel 1 ( pause & exit /b 1 )
start "" "apercu.html"
