#!/usr/bin/env bash
# Actualiza AGROPOLY en el VPS. Como usuario deploy, desde la carpeta del repo:  ./deploy/deploy.sh
# Reinicia el servidor: corta las partidas en línea que estén abiertas.
set -euo pipefail
cd "$(dirname "$0")/.."

PNPM="npx -y pnpm@9.14.0"   # la versión del proyecto, no la que tenga instalada el VPS
BRANCH="${BRANCH:-main}"

echo "==> Trayendo origin/$BRANCH"
git fetch origin "$BRANCH"
git reset --hard "origin/$BRANCH"

echo "==> Instalando dependencias"
$PNPM install --frozen-lockfile

echo "==> Compilando la web (sin direcciones fijas: usa la del navegador)"
VITE_API_URL= VITE_COLYSEUS_URL= $PNPM --filter ./apps/web build

echo "==> Reiniciando"
pm2 startOrReload deploy/ecosystem.config.cjs --update-env
pm2 save

for _ in $(seq 1 15); do
  sleep 2
  if curl -fsS http://127.0.0.1:3040/health >/dev/null 2>&1; then
    echo "OK: AGROPOLY responde en el puerto 3040"
    exit 0
  fi
done
echo "La app no respondió. Revisar: pm2 logs agropoly --lines 40 --nostream" >&2
exit 1
