import './lib/env'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { serve } from '@hono/node-server'
import { Server } from 'colyseus'
import type { Server as HttpServer } from 'http'
import { initSentry } from './lib/sentry'

initSentry()
import voiceRoutes       from './api/voice'
import educationRoutes   from './api/education'
import leaderboardRoutes from './api/leaderboard'
import sessionsRoutes    from './api/sessions'
import analyticsRoutes   from './api/analytics'
import historiasRoutes   from './api/historias'
import { GameRoom }      from './rooms/GameRoom'
import { mountWeb }      from './lib/web-app'

const app = new Hono()

app.use('*', logger())
app.use('*', cors({
  origin:      process.env.WEB_URL ?? 'http://localhost:5173',
  credentials: true,  // required for admin cookies on cross-origin requests
}))

app.get('/health', c => c.json({ status: 'ok', service: 'agropoly-server' }))

app.route('/api/voice',       voiceRoutes)
app.route('/api/education',   educationRoutes)
app.route('/api/leaderboard', leaderboardRoutes)
app.route('/api/sessions',    sessionsRoutes)
app.route('/api/analytics',   analyticsRoutes)
app.route('/api/historias',   historiasRoutes)

// Si la web está compilada, este mismo servidor la entrega (ver docs/DESPLIEGUE.md)
const WEB_DIST = process.env.WEB_DIST ?? '../web/dist'
if (mountWeb(app, WEB_DIST)) console.log(`[web] Sirviendo la web desde ${WEB_DIST}`)

const PORT = Number(process.env.PORT ?? 2567)

// Hono creates its own http.Server; Colyseus attaches WebSocket upgrades to it
// HOST=127.0.0.1 detrás de Nginx; sin definirlo atiende a toda la red (la versión interna)
const httpServer = serve({ fetch: app.fetch, port: PORT, hostname: process.env.HOST }, () => {
  console.log(`\n🌾 AGROPOLY BFA Server running on port ${PORT}\n`)
})

const gameServer = new Server({ server: httpServer as unknown as HttpServer })
gameServer.define('game_room', GameRoom)
