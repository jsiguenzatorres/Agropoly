@echo off
rem Hace que el juego arranque solo al encender esta computadora, sin que nadie inicie sesion.
rem Crea una tarea de Windows que corre iniciar.bat con la cuenta "Servicio local" (S-1-5-19), que
rem casi no tiene permisos: solo lee esta carpeta y escribe en datos.
setlocal
title AGROPOLY BFA - arranque automatico
for %%I in ("%~dp0.") do set "CARPETA=%%~fI"
set "TAREA=AGROPOLY BFA"
set "OPCION=%~1"

fltmc >nul 2>&1
if errorlevel 1 (
  echo Hace falta permiso de administrador: cerra esta ventana, hace clic derecho en
  echo arranque-automatico.bat y elegi "Ejecutar como administrador".
  goto fin
)
if /i "%OPCION%"=="activar" goto activar
if /i "%OPCION%"=="quitar" goto quitar
echo.
echo   1. Activar: el juego arranca solo al encender esta computadora
echo   2. Quitar: apaga el juego y vuelve a abrirse solo a mano, con iniciar.bat
echo   3. Salir
echo.
choice /c 123 /n /m "Elegi 1, 2 o 3: "
if errorlevel 3 exit /b 0
if errorlevel 2 goto quitar

:activar
call :apagar
powershell -NoProfile -Command ^
  "$exe = Join-Path $env:CARPETA 'node.exe';" ^
  "if (Get-Process node -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe }) { exit 1 }"
if errorlevel 1 (
  echo El juego esta abierto con iniciar.bat. Cerra esa ventana y volve a intentar.
  goto fin
)
if not exist "%CARPETA%\datos" mkdir "%CARPETA%\datos"
icacls "%CARPETA%" /grant "*S-1-5-19:(OI)(CI)RX" /T /C /Q >nul
icacls "%CARPETA%\datos" /grant "*S-1-5-19:(OI)(CI)M" /T /C /Q >nul
rem Sin limite de tiempo: de fabrica, Windows corta las tareas a los 3 dias
powershell -NoProfile -Command ^
  "$ErrorActionPreference = 'Stop'; $q = [string][char]34;" ^
  "$accion = New-ScheduledTaskAction -Execute ($q + (Join-Path $env:CARPETA 'iniciar.bat') + $q) -Argument 'auto' -WorkingDirectory $env:CARPETA;" ^
  "$cuando = New-ScheduledTaskTrigger -AtStartup;" ^
  "$cuenta = New-ScheduledTaskPrincipal -UserId 'S-1-5-19' -LogonType ServiceAccount;" ^
  "$ajustes = New-ScheduledTaskSettingsSet -ExecutionTimeLimit (New-TimeSpan) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -MultipleInstances IgnoreNew -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1);" ^
  "$null = Register-ScheduledTask -TaskName $env:TAREA -Action $accion -Trigger $cuando -Principal $cuenta -Settings $ajustes -Force;" ^
  "Start-ScheduledTask -TaskName $env:TAREA"
if errorlevel 1 (
  echo.
  echo No se pudo crear la tarea. El mensaje de arriba dice por que.
  goto fin
)
echo Arrancando...
for /l %%N in (1,1,15) do (
  ping -n 2 127.0.0.1 >nul
  findstr /c:"running on port" "%CARPETA%\datos\registro.txt" >nul 2>&1 && goto listo
)
echo La tarea quedo creada, pero el juego no respondio. Revisa datos\registro.txt
goto fin

:listo
echo.
echo Listo: el juego ya esta funcionando y va a arrancar solo al encender esta computadora.
echo Ya podes cerrar esta ventana. No hace falta abrir iniciar.bat.
findstr /b /r /c:"ADMIN_PASSWORD=..*" "%CARPETA%\configuracion.txt" >nul || echo Aviso: sin ADMIN_PASSWORD en configuracion.txt, el panel de datos queda apagado.
goto fin

:quitar
call :apagar
powershell -NoProfile -Command "Unregister-ScheduledTask -TaskName $env:TAREA -Confirm:$false -ErrorAction SilentlyContinue; if (Get-ScheduledTask -TaskName $env:TAREA -ErrorAction SilentlyContinue) { exit 1 }"
if errorlevel 1 (echo No se pudo quitar la tarea.) else echo Listo: el juego se apago y ya no arranca solo. Los datos quedan guardados.
goto fin

:apagar
rem Detiene la tarea y, si quedo suelto, el node.exe de ESTA carpeta (ningun otro)
powershell -NoProfile -Command ^
  "$t = Get-ScheduledTask -TaskName $env:TAREA -ErrorAction SilentlyContinue; if (-not $t) { exit 0 };" ^
  "$exe = Join-Path $env:CARPETA 'node.exe';" ^
  "if ($t.State -eq 'Running') { Stop-ScheduledTask -TaskName $env:TAREA; Start-Sleep 1; Get-Process node -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe } | Stop-Process -Force; Start-Sleep 1 }"
exit /b 0

:fin
if "%OPCION%"=="" pause
