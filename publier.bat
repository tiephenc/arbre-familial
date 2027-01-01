@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
set "PYTHONUTF8=1"
set "PY=python"
where python >nul 2>nul || set "PY=py"
echo.
echo   Publication de l'arbre
echo   ----------------------
echo   Le site est chiffré avec le mot de passe de la famille.
echo   Utilise toujours le même mot de passe (sinon il faudra le redonner à tout le monde).
echo.
%PY% outils\build_site.py famille.ged preuves index.html --demander %SITE%
if errorlevel 1 ( echo. & echo   Rien n'a été publié. & pause & exit /b 1 )
echo.
echo   Le site chiffré est prêt (index.html).
echo   Fichiers qui seront envoyés sur GitHub :
git status --short -- m index.html sw.js manifest.webmanifest icon-192.png icon-512.png icon-maskable-512.png favicon.ico
echo.
set "OK=N"
set /p "OK=  Envoyer maintenant sur GitHub ? (O/N, N par défaut) : "
if /i not "%OK%"=="O" (
  echo.
  echo   Pas d'envoi. Pour l'envoyer plus tard :
  echo     git add -A m ^& git add index.html sw.js manifest.webmanifest icon-*.png favicon.ico
  echo     git commit -m "Mise à jour de l'arbre"
  echo     git push
  echo.
  pause
  exit /b 0
)
git add -A m
git add index.html sw.js manifest.webmanifest icon-192.png icon-512.png icon-maskable-512.png favicon.ico
git commit -m "Mise à jour de l'arbre"
git push
echo.
echo   C'est en ligne d'ici une à deux minutes.
pause
