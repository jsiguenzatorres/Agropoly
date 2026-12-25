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

Por HTTP, sin certificado, no están disponibles: instalar el juego como app, funcionar sin conexión al servidor y los comandos de voz (que además necesitan Internet en el navegador). Compartir por WhatsApp tampoco funciona sin Internet. Si el banco tiene certificados internos, se puede poner HTTPS más adelante.

Para actualizar: volver a armar el paquete y reemplazar la carpeta, conservando `datos/` y `configuracion.txt`.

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

## Lo que falta

| # | Tarea | Escenario | Quién / modelo |
|---|---|---|---|
| 1 | Definir `ADMIN_PASSWORD` en `apps/server/.env` del VPS y reiniciar (`pm2 restart agropoly`). Mientras tanto hay una contraseña temporal distinta en cada arranque. | B | Juan |
| 2 | Confirmar con TI qué equipo lo tendrá, su sistema operativo y si permiten `node.exe` y el puerto. | A | BFA |
| 3 | Que arranque solo al encender el equipo, sin ventana abierta (servicio de Windows). | A | Sonnet |
| 4 | Revisar la seguridad de los puntos públicos (partidas, analítica, salas) ya publicados. | B | Opus |
| 5 | Respaldo programado de la base de datos. | A y B | Haiku |
| 6 | Permiso del BFA para mostrar su logo y diseños en público. | B | BFA |
