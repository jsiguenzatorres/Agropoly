// Lee apps/server/.env si existe (ADMIN_PASSWORD, WEB_URL, PORT...). Lo que ya venga definido en la
// terminal manda sobre el archivo. Se importa antes que todo lo demás.

try { process.loadEnvFile('.env') } catch { /* sin archivo .env: valores por defecto */ }
