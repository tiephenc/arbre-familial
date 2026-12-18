@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
set "PYTHONUTF8=1"
set "PY=python"
where python >nul 2>nul || set "PY=py"
echo.
echo   Éditeur de l'arbre
echo   ------------------
echo   La page s'ouvre dans ton navigateur. Chaque modification est
echo   enregistrée dans famille.ged (une copie de sécurité est gardée
echo   dans le dossier « sauvegardes »).
echo.
echo   Pour arrêter : ferme cette fenêtre noire.
echo.
%PY% outils\serveur_edition.py
if errorlevel 1 pause
