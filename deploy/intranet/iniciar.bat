@echo off
rem Abre el juego y lo vuelve a arrancar si se cae.
rem "iniciar.bat auto" lo usa la tarea de Windows: sin ventana, con el registro en datos\registro.txt
cd /d "%~dp0"
set NODE_ENV=production
set WEB_DIST=web
set DB_PATH=datos\agropoly.db
if /i "%~1"=="auto" goto auto

title AGROPOLY BFA
:arrancar
"%~dp0node.exe" --env-file=configuracion.txt app\server.cjs
echo.
echo El juego se detuvo. Se vuelve a arrancar en 5 segundos. Para apagarlo, cerra esta ventana.
rem ping como espera: "timeout" falla cuando no hay ventana
ping -n 6 127.0.0.1 >nul
goto arrancar

:auto
rem Sin ventana nadie veria una clave temporal: sin ADMIN_PASSWORD el panel queda apagado
set ADMIN_TEMP_PASSWORD=0
if not exist datos mkdir datos
if exist datos\registro.txt move /y datos\registro.txt datos\registro.anterior.txt >nul
:arrancar_auto
"%~dp0node.exe" --env-file=configuracion.txt app\server.cjs >> datos\registro.txt 2>&1
ping -n 6 127.0.0.1 >nul
goto arrancar_auto
