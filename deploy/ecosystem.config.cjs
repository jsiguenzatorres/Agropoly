// PM2 en el VPS (mismo patrón que las otras apps). Las claves van en apps/server/.env, no aquí.
const path = require('node:path')
const root = path.resolve(__dirname, '..')

module.exports = {
  apps: [{
    name: 'agropoly',
    cwd: path.join(root, 'apps/server'),
    script: 'node',
    args: '--import tsx src/index.ts',
    interpreter: 'none',
    instances: 1,          // las salas viven en memoria: nunca en modo cluster
    autorestart: true,
    max_memory_restart: '600M',
    env: {
      NODE_ENV: 'production',
      HOST: '127.0.0.1',   // solo Nginx llega a la app
      PORT: 3040,
      WEB_DIST: '../web/dist',
      DB_PATH: path.resolve(root, '../agropoly-data/agropoly.db'),   // fuera del código
      ADMIN_TEMP_PASSWORD: '0',   // sin ADMIN_PASSWORD el panel queda apagado (no se imprime ninguna)
    },
  }],
}
