import './lib/env'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { bodyLimit } from 'hono/body-limit'
import { serve } from '@hono/node-server'
import { Server, matchMaker } from '@colyseus/core'
import { WebSocketTransport } from '@colyseus/ws-transport'
import type { Server as HttpServer } from 'http'
import { createServer as createHttpsServer } from 'https'
import { readFileSync } from 'fs'
import { initSentry } from './lib/sentry'

initSentry()
import voiceRoutes       from './api/voice'
import educationRoutes   from './api/education'
import leaderboardRoutes from './api/leaderboard'
import sessionsRoutes    from './api/sessions'
import analyticsRoutes   from './api/analytics'
import historiasRoutes   from './api/historias'
import roomsRoutes       from './api/rooms'
import networkRoutes     from './api/network'
import { GameRoom }      from './rooms/GameRoom'
import { mountWeb }      from './lib/web-app'
import { securityHeaders, guardMatchmaking } from './lib/http-guards'
import { requestIp }     from './lib/client-ip'
import { quietLog }      from './lib/quiet-log'
import { pruneData }     from './db'

const app = new Hono()
const PRODUCTION = process.env.NODE_ENV === 'production'
// Otras direcciones que pueden llamar al servidor, además de la suya propia
const WEB_URLS = process.env.WEB_URL ? [process.env.WEB_URL] : PRODUCTION ? [] : ['http://localhost:5173']
const MAX_BODY = 64 * 1024

// En producción no se anota cada petición (Nginx ya lo hace): así nadie llena el disco
if (!PRODUCTION) app.use('*', logger())
app.use('*', securityHeaders)
app.use('*', cors({
  origin:      WEB_URLS,
  credentials: true,  // required for admin cookies on cross-origin requests
}))
app.use('/api/*', bodyLimit({ maxSize: MAX_BODY, onError: c => c.json({ error: 'too large' }, 413) }))
app.onError((err, c) => {
  console.error('[http]', String(err.message).slice(0, 200))
  return c.json({ error: 'internal error' }, 500)
})

app.get('/health', c => c.json({ status: 'ok', service: 'agropoly-server' }))

app.route('/api/voice',       voiceRoutes)
app.route('/api/education',   educationRoutes)
app.route('/api/leaderboard', leaderboardRoutes)
app.route('/api/sessions',    sessionsRoutes)
app.route('/api/analytics',   analyticsRoutes)
app.route('/api/historias',   historiasRoutes)
app.route('/api/rooms',       roomsRoutes)
app.route('/api/network',     networkRoutes)

// Si la web está compilada, este mismo servidor la entrega (ver docs/DESPLIEGUE.md)
const WEB_DIST = process.env.WEB_DIST ?? '../web/dist'
if (mountWeb(app, WEB_DIST)) console.log(`[web] Sirviendo la web desde ${WEB_DIST}`)

const PORT = Number(process.env.PORT ?? 2567)

// Con certificado (red interna sin Nginx) se atiende por HTTPS y la contraseña viaja cifrada
// Un solo .pfx (lo habitual en redes Windows) o los dos archivos .pem
const { TLS_PFX, TLS_PFX_PASSWORD, TLS_CERT, TLS_KEY } = process.env
const certificate = TLS_PFX
  ? { pfx: readFileSync(TLS_PFX), passphrase: TLS_PFX_PASSWORD }
  : TLS_CERT && TLS_KEY ? { cert: readFileSync(TLS_CERT), key: readFileSync(TLS_KEY) } : null
const tls = certificate ? { createServer: createHttpsServer, serverOptions: certificate } : {}

pruneData()
setInterval(() => pruneData(), 6 * 3600_000).unref()

// Hono creates its own http.Server; Colyseus attaches WebSocket upgrades to it
// HOST=127.0.0.1 detrás de Nginx; sin definirlo atiende a toda la red (la versión interna)
const httpServer = serve({ fetch: app.fetch, port: PORT, hostname: process.env.HOST, ...tls }, () => {
  console.log(`\n🌾 AGROPOLY BFA Server running on port ${PORT}\n`)
})

const gameServer = new Server({
  transport: new WebSocketTransport({ server: httpServer as unknown as HttpServer }),
  logger: quietLog,
})
gameServer.define('game_room', GameRoom)
// La web solo usa estas tres; "join" y "joinOrCreate" meterían a cualquiera en una sala ajena
const { controller } = matchMaker
controller.exposedMethods = ['create', 'joinById', 'reconnect']
// Cada sala nace sabiendo desde dónde se abrió; va al final para pisar lo que mande el navegador
const invoke = controller.invokeMethod
controller.invokeMethod = (method, roomName, options, auth) =>
  invoke.call(controller, method, roomName, { ...options, openerIp: requestIp(auth?.request) }, auth)
guardMatchmaking(httpServer as unknown as HttpServer, MAX_BODY, WEB_URLS)
