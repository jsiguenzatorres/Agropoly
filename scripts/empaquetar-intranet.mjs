// Arma la carpeta para instalar AGROPOLY dentro de una red sin salida a internet:
// se copia a una computadora o servidor Windows y se abre con doble clic en iniciar.bat.
// No hay que instalar Node ni nada más. Uso: npm run paquete:intranet
//
// Volver a correrlo actualiza el programa. No toca datos/, ni configuracion.txt si tiene ajustes.

import { execSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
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
// Windows necesita fin de línea CRLF en los .bat, los haya guardado Git como los haya guardado
for (const name of ['iniciar.bat', 'arranque-automatico.bat']) {
  writeFileSync(join(out, name), text(readFileSync(join(root, 'deploy/intranet', name), 'utf8').trimEnd().split(/\r?\n/)))
}
const CONFIG = text([
  '# Contraseña del panel de datos y del editor de historias (/admin/historias).',
  '# Sin definirla, se genera una distinta en cada arranque y se muestra en la ventana.',
  '# Quitá el # y escribí la tuya (16 caracteres o más, distinta de la de la web pública):',
  '# ADMIN_PASSWORD=',
  '',
  '# Certificado del área de TI para el nombre de esta computadora. Con él, el juego se atiende por',
  '# https:// y el panel se puede abrir desde otras computadoras. Copiá el archivo a esta carpeta y',
  '# quitá los # de UNA de las dos opciones:',
  '# TLS_PFX=certificado.pfx',
  '# TLS_PFX_PASSWORD=',
  '#',
  '# TLS_CERT=certificado.pem',
  '# TLS_KEY=clave.pem',
  '',
  '# Puerto en el que atiende el juego:',
  'PORT=2567',
])
// Si nadie la tocó se renueva; si ya tiene ajustes se respeta y la nueva queda al lado como ejemplo
const configPath = join(out, 'configuracion.txt')
const settings = existsSync(configPath)
  ? readFileSync(configPath, 'utf8').split(/\r?\n/).filter(l => l.trim() && !l.startsWith('#') && l.trim() !== 'PORT=2567')
  : []
rmSync(join(out, 'configuracion.ejemplo.txt'), { force: true })
writeFileSync(settings.length ? join(out, 'configuracion.ejemplo.txt') : configPath, CONFIG)

const git = args => execSync(`git ${args}`, { cwd: root, encoding: 'utf8' }).trim()
const version = `${git('log -1 --format=%cs')} (${git('rev-parse --short HEAD')}${git('status --porcelain -uno') ? ', con cambios sin subir' : ''})`

writeFileSync(join(out, 'LEEME.txt'), '﻿' + text([
  'AGROPOLY BFA - instalación en la red interna',
  `Versión: ${version}`,
  '',
  'INSTALAR',
  '1. Copiar esta carpeta completa a una computadora o servidor con Windows de 64 bits.',
  '2. Abrir configuracion.txt y definir la contraseña del panel.',
  '3. Doble clic en iniciar.bat. La ventana debe quedar abierta: si se cierra, el juego se detiene.',
  '4. En esa computadora: http://localhost:2567',
  '   Desde otras de la red: http://NOMBRE-O-IP-DE-ESA-COMPUTADORA:2567',
  '',
  'Las demás computadoras solo necesitan el navegador (Edge o Chrome); no se instala nada.',
  'La dirección para pasarles sale en el menú del juego, con el botón «Compartir el juego».',
  'Para que puedan entrar, el área de TI debe permitir el puerto 2567 en el firewall de la',
  'computadora que tiene el juego.',
  '',
  'QUE ARRANQUE SOLO AL ENCENDER LA COMPUTADORA (opcional)',
  '1. Cerrar la ventana de iniciar.bat, si está abierta.',
  '2. Clic derecho en arranque-automatico.bat, "Ejecutar como administrador" y elegir 1.',
  'El juego queda funcionando sin ventana, aunque nadie inicie sesión. La carpeta debe estar en el',
  'disco de esa computadora, no en una unidad de red, y no hay que moverla después. Si algo falla,',
  'el motivo queda en datos\\registro.txt. Para deshacerlo, el mismo archivo y elegir 2.',
  'Con este modo hay que definir la contraseña en configuracion.txt; sin ella el panel queda apagado.',
  '',
  'PANEL DE DATOS Y EDITOR DE HISTORIAS',
  'Sin certificado se abren solo en la computadora que tiene el juego, con http://localhost:2567,',
  'para que la contraseña no viaje sin cifrar por la red. Jugar funciona desde cualquiera.',
  'Para abrirlos desde otras, pedir a TI un certificado para el nombre de esa computadora (sirve un',
  'archivo .pfx) y ponerlo en configuracion.txt. La dirección pasa a empezar con https://.',
  '',
  'ACTUALIZAR A UNA VERSIÓN NUEVA',
  '1. Cerrar la ventana de iniciar.bat o, si arranca solo, abrir arranque-automatico.bat y elegir 2.',
  '2. Guardar una copia de la carpeta datos y de configuracion.txt.',
  '3. Borrar las carpetas app y web, y copiar encima el contenido de la carpeta nueva, sin',
  '   reemplazar configuracion.txt.',
  '4. Abrir iniciar.bat, o activar otra vez el arranque automático. En las otras computadoras, recargar la página.',
  '',
  'RESPALDAR',
  'Los datos (partidas, marcador e historias) quedan en la carpeta datos. Para respaldarlos: cerrar',
  'el juego y copiar esa carpeta completa.',
  '',
  'DERECHOS',
  '© 2026 Banco de Fomento Agropecuario (BFA). Todos los derechos reservados. AGROPOLY, BFA y sus',
  'logotipos son marcas del Banco de Fomento Agropecuario. El aviso completo está en el menú del',
  'juego, en «Derechos y marcas». Los componentes de terceros conservan sus propias licencias.',
]))
console.log(`\nListo: ${out}`)
