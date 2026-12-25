// Arma la carpeta para instalar AGROPOLY dentro de una red sin salida a internet:
// se copia a una computadora o servidor Windows y se abre con doble clic en iniciar.bat.
// No hay que instalar Node ni nada más. Uso: npm run paquete:intranet
//
// Volver a correrlo actualiza el programa y no toca datos/ ni configuracion.txt.

import { execSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const server = join(root, 'apps/server')
const out = join(root, 'dist-intranet/agropoly')
const requireFrom = dir => createRequire(join(dir, 'package.json'))
const packageDir = (name, from) => dirname(requireFrom(from).resolve(`${name}/package.json`))

console.log('1/3 Compilando la web…')
execSync('npx -y pnpm@9.14.0 --filter ./apps/web build', {
  cwd: root, stdio: 'inherit',
  // Vacías a propósito: la web debe usar la dirección desde la que se abra
  env: { ...process.env, VITE_API_URL: '', VITE_COLYSEUS_URL: '' },
})

console.log('2/3 Compilando el servidor…')
for (const part of ['app', 'web']) rmSync(join(out, part), { recursive: true, force: true })
mkdirSync(join(out, 'app/node_modules'), { recursive: true })

const { build } = requireFrom(packageDir('tsx', server))('esbuild')
await build({
  entryPoints: [join(server, 'src/index.ts')],
  outfile: join(out, 'app/server.cjs'),
  bundle: true,
  platform: 'node',
  target: 'node22',
  tsconfig: join(server, 'tsconfig.json'),
  // better-sqlite3 es nativo (se copia aparte); los otros dos son aceleradores opcionales de ws
  external: ['better-sqlite3', 'bufferutil', 'utf-8-validate'],
  logLevel: 'warning',
})

// better-sqlite3 y lo que carga al arrancar, sin el código fuente de SQLite
const sqlite = packageDir('better-sqlite3', server)
const bindings = packageDir('bindings', sqlite)
for (const dir of [sqlite, bindings, packageDir('file-uri-to-path', bindings)]) {
  cpSync(dir, join(out, 'app/node_modules', basename(dir)), {
    recursive: true, dereference: true,
    filter: src => !/[\\/](deps|src|obj|node_modules[\\/]\.bin)([\\/]|$)/.test(src.slice(dir.length)),
  })
}

console.log('3/3 Copiando archivos…')
cpSync(join(root, 'apps/web/dist'), join(out, 'web'), { recursive: true })
cpSync(process.execPath, join(out, basename(process.execPath)))

const text = lines => lines.join('\r\n') + '\r\n'
writeFileSync(join(out, 'iniciar.bat'), text([
  '@echo off',
  'cd /d "%~dp0"',
  'set NODE_ENV=production',
  'set WEB_DIST=web',
  'set DB_PATH=datos\\agropoly.db',
  ':arrancar',
  '"%~dp0node.exe" --env-file=configuracion.txt app\\server.cjs',
  'echo.',
  'echo El juego se detuvo. Se vuelve a arrancar en 5 segundos. Para apagarlo, cerra esta ventana.',
  'timeout /t 5 /nobreak >nul',
  'goto arrancar',
]))
if (!existsSync(join(out, 'configuracion.txt'))) {
  writeFileSync(join(out, 'configuracion.txt'), text([
    '# Contraseña del panel de datos y del editor de historias (/admin/historias).',
    '# Sin definirla, se genera una distinta en cada arranque y se muestra en la ventana.',
    '# Quitá el # y escribí la tuya (16 caracteres o más, distinta de la de la web pública):',
    '# ADMIN_PASSWORD=',
    '',
    '# Con un certificado del área de TI el juego se atiende por HTTPS y la contraseña viaja cifrada.',
    '# Copiá los dos archivos a esta carpeta y quitá los #:',
    '# TLS_CERT=certificado.pem',
    '# TLS_KEY=clave.pem',
    '',
    '# Puerto en el que atiende el juego:',
    'PORT=2567',
  ]))
}
writeFileSync(join(out, 'LEEME.txt'), '﻿' + text([
  'AGROPOLY BFA - instalación en la red interna',
  '',
  '1. Copiar esta carpeta completa a una computadora o servidor con Windows de 64 bits.',
  '2. Abrir configuracion.txt y definir la contraseña del panel.',
  '3. Doble clic en iniciar.bat. La ventana debe quedar abierta: si se cierra, el juego se detiene.',
  '4. En esa computadora: http://localhost:2567',
  '   Desde otras de la red: http://NOMBRE-O-IP-DE-ESA-COMPUTADORA:2567',
  '',
  'Las demás computadoras solo necesitan el navegador (Edge o Chrome); no se instala nada.',
  'Para que puedan entrar, el área de TI debe permitir el puerto 2567 en el firewall de la',
  'computadora que tiene el juego.',
  '',
  'Recomendado: pedir a TI un certificado para el nombre de esa computadora y ponerlo en',
  'configuracion.txt. Sin él, la contraseña del panel viaja sin cifrar por la red.',
  '',
  'Los datos (partidas, marcador e historias) quedan en la carpeta datos. Respaldarla es copiarla.',
]))
console.log(`\nListo: ${out}`)
