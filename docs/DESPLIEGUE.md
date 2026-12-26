# AGROPOLY BFA — Despliegue en dos escenarios

El mismo programa sirve para los dos. Un solo servidor entrega la web y las salas en un solo puerto, y la web usa la dirección desde la que se abrió: no hay que compilar una versión distinta para cada lugar.

| | A. Red interna del BFA (empleados) | B. Web (clientes y usuarios) |
|---|---|---|
| Internet | No tiene | Sí |
| Dónde corre | Una computadora o servidor Windows del banco | VPS de Hostinger, junto a las otras apps |
| En cada equipo | Solo el navegador (Edge o Chrome) | Solo el navegador |
| Dirección | `http://equipo:2567` | `https://agropoly.ianovatechsystems.com` |
| Datos | Quedan dentro del banco | Quedan en el VPS |

Los dos tienen bases de datos separadas: el marcador y las estadísticas **no** se comparten entre sí.

## A. Red interna

```
npm run paquete:intranet
```

Deja en `dist-intranet/agropoly` una carpeta (unos 105 MB) con su propio `node.exe`. Se copia al equipo que el área de TI designe y se abre con `iniciar.bat`. Las instrucciones van dentro, en `LEEME.txt`.

**Probado** (2026-12-24) con la carpeta copiada fuera del proyecto y todo acceso a otros sitios bloqueado: partida sola y partida en línea, por `localhost` y por la IP de la red, sin errores y sin ningún pedido a Internet (las letras van dentro del juego).

Lo que TI tiene que permitir: ejecutar `node.exe` en ese equipo y abrir el puerto 2567 en su firewall. En los equipos de los empleados no se toca nada.

**Pasar la dirección.** El menú del juego tiene el botón «Compartir el juego»: muestra la dirección para las demás computadoras, también si en el equipo que lo tiene está abierto como `localhost`.

**Panel y certificado.** Sin certificado, el panel y el editor de historias solo se abren en la computadora que tiene el juego (`http://localhost:2567`): así la contraseña no viaja sin cifrar por la red. Jugar funciona desde cualquiera. Para abrirlos desde otras, TI entrega un certificado para el nombre de ese equipo: un `.pfx` (`TLS_PFX` y `TLS_PFX_PASSWORD`) o dos `.pem` (`TLS_CERT` y `TLS_KEY`), que se definen en `configuracion.txt`; la dirección pasa a ser `https://`. Si el programa se cae, `iniciar.bat` lo vuelve a arrancar.

**Arranque al encender (opcional).** `arranque-automatico.bat`, abierto como administrador, crea una tarea de Windows que corre `iniciar.bat` sin ventana y sin que nadie inicie sesión. Usa la cuenta «Servicio local», que solo puede leer la carpeta y escribir en `datos/`. El registro queda en `datos/registro.txt`. El mismo archivo la quita.

Por HTTP, sin certificado, no están disponibles: instalar el juego como app, funcionar sin conexión al servidor y los comandos de voz (que además necesitan Internet en el navegador). Compartir por WhatsApp tampoco funciona sin Internet.

Para actualizar: volver a armar el paquete y seguir los pasos de `LEEME.txt`, que conservan `datos/` y `configuracion.txt`. El mismo archivo dice qué versión es cada copia.

## B. Web en el VPS

**Publicado el 2026-12-24** en `https://agropoly.ianovatechsystems.com` y probado allí: partida sola, sala en línea, certificado, instalable como app y el límite de Nginx al ingreso del panel. Mismo patrón que las otras apps: código en la carpeta del usuario `deploy`, proceso en PM2, Nginx como intermediario y certificado con Certbot. Los archivos están en `deploy/`.

Revisado en el VPS (2026-12-24, solo lectura): Ubuntu 24.04, Node 22, PM2 y Certbot instalados, espacio y memoria de sobra, puerto **3040** libre (el 3010 está ocupado) y cortafuegos que solo deja pasar 22, 80 y 443.

### Primera vez

1. En hPanel → DNS de `ianovatechsystems.com`: registro **A** `agropoly` hacia la IP del VPS.
2. Subir a GitHub la rama que se va a publicar (la que sigue `deploy.sh` es `main`).
3. Como `deploy`: `git clone https://github.com/jsiguenzatorres/Agropoly.git ~/agropoly`
4. `cp ~/agropoly/deploy/env.ejemplo ~/agropoly/apps/server/.env` y definir `ADMIN_PASSWORD` allí.
5. `cd ~/agropoly && ./deploy/deploy.sh`
6. Como `root`: instalar el sitio de Nginx y pedir el certificado (los comandos están al inicio de `deploy/nginx-agropoly.conf`).

### Actualizar

`cd ~/agropoly && ./deploy/deploy.sh`

- Un solo proceso: las salas viven en memoria. No usar el modo cluster de PM2.
- Reiniciar el servidor corta las partidas en línea que estén abiertas.
- La base de datos queda en `~/agropoly-data/`, fuera del código.

## Protecciones

Valen en los dos escenarios, porque van en el propio programa: límite de tamaño de lo que se recibe, freno a los intentos de ingreso al panel, salas fuera de cualquier listado (se entra con un código de 6 o el enlace), cupo de 6 jugadores y 6 espectadores, tope de salas (en total y por dirección), cierre de las salas en las que nadie hace nada, revisión de cada mensaje antes de leerlo, tope de líneas en el registro, borrado de eventos viejos y cabeceras de seguridad. El VPS agrega los frenos de Nginx y la rotación de registros (`deploy/logrotate-agropoly`, se copia a `/etc/logrotate.d/`).

El marcador público cuenta solo las partidas en línea de 5 minutos y 20 turnos o más. Las jugadas contra la computadora ocurren en el navegador y cualquiera podría inventarlas. Como no hay cuentas de usuario, el nombre lo escribe cada quien: el marcador es para divertirse, no para dar premios.

Los topes por dirección son holgados porque un aula suele salir a Internet por una sola: 60 salas abiertas a la vez y 100 creadas cada 10 minutos (`GameRoom.ts` y `http-guards.ts`).

Con las 500 salas ocupadas nadie se queda afuera: se cierra una de la conexión que más tiene, empezando por la que lleva más tiempo sin usarse. A una conexión con 20 salas o menos nunca se le corta una partida en la que haya gente jugando, y a quien tiene una sola no se la quita nadie (`pickRoomToClose` en `room-logic.ts`).

## Lo que falta

| # | Tarea | Escenario | Quién / modelo |
|---|---|---|---|
| 1 | Confirmar que `ADMIN_PASSWORD` del VPS tenga 16 caracteres o más (sin ella el panel queda desactivado). | B | Juan |
| 2 | Confirmar con TI qué equipo lo tendrá, su sistema operativo y si permiten `node.exe` y el puerto. Pedirles un certificado para ese equipo. | A | BFA |
| 3 | Probar `arranque-automatico.bat` y el acceso desde otra computadora en el equipo definitivo. | A | BFA |
| 4 | Respaldo programado de la base de datos. | A y B | Haiku |
| 5 | Permiso del BFA para mostrar su logo y diseños en público. | B | BFA |
| 6 | Antes de conectar voz o educación a un servicio de pago: exigir sesión o cupo en esas rutas, que hoy son públicas. | B | Sonnet |
