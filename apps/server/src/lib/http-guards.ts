// Protecciones HTTP que valen igual detrás de Nginx que en la red interna.

import type { MiddlewareHandler } from 'hono'
import type { IncomingMessage, Server, ServerResponse } from 'node:http'
import { requestIp } from './client-ip'
import { createLimiter } from './rate-limit'

const CSP = [
  "default-src 'self'",
  // El texto 3D del tablero corre en un trabajador armado desde blob: y usa WebAssembly
  "script-src 'self' blob: 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "media-src 'self' data: blob:",
  "connect-src 'self' data: blob: ws: wss:",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')

export const securityHeaders: MiddlewareHandler = async (c, next) => {
  await next()
  const h = c.res.headers
  h.set('Content-Security-Policy', CSP)
  h.set('X-Content-Type-Options', 'nosniff')
  h.set('X-Frame-Options', 'DENY')
  h.set('Referrer-Policy', 'same-origin')
  h.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  // Solo en la versión pública: en la red interna por HTTP dejaría a la gente sin poder entrar
  if (c.req.header('x-forwarded-proto') === 'https') h.set('Strict-Transport-Security', 'max-age=31536000')
}

/** Los navegadores mandan Origin: se acepta la misma dirección del juego y las permitidas. */
export function isAllowedOrigin(origin: string, host: string | undefined, allowed: readonly string[]): boolean {
  try {
    const url = new URL(origin)
    return url.host === host || allowed.includes(url.origin)
  } catch {
    return false
  }
}

// Lo único que usa la web. Colyseus aceptaría "/matchmake/" en cualquier parte de la dirección
// (/?/matchmake/…, /x/matchmake/…), y así se esquivaban los frenos de Nginx.
const MATCHMAKE = /^\/matchmake\/(create|joinById|reconnect)\/[\w-]{1,64}$/

const WINDOW_MS = 10 * 60_000
// Por dirección, holgado: un aula entera puede salir a Internet por una sola
const MAX_REQUESTS = 3000
const MAX_CREATED  = 100

/**
 * Colyseus atiende /matchmake por fuera de Hono y lee el cuerpo sin ningún tope. Esto se pone
 * delante: rechaza rutas y sitios ajenos, cuerpos grandes y a quien pide demasiado. Se llama
 * después de crear el servidor de Colyseus, que es quien registra sus propios manejadores.
 */
export function guardMatchmaking(
  server: Server, maxBytes: number, allowed: readonly string[],
  limits = { requests: MAX_REQUESTS, created: MAX_CREATED },
): void {
  const inner = server.listeners('request') as Array<(req: IncomingMessage, res: ServerResponse) => void>
  const requests = createLimiter(limits.requests, WINDOW_MS)
  const created  = createLimiter(limits.created, WINDOW_MS)
  server.removeAllListeners('request')
  const refuse = (res: ServerResponse, status: number, error: string) => {
    res.writeHead(status, { Connection: 'close', 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ error }))
  }
  server.on('request', (req: IncomingMessage, res: ServerResponse) => {
    if (req.url?.includes('/matchmake')) {
      const action = MATCHMAKE.exec(req.url)?.[1]
      if (!action) return refuse(res, 404, 'not found')
      const origin = req.headers.origin
      if (origin && !isAllowedOrigin(origin, req.headers.host, allowed)) return refuse(res, 403, 'forbidden')
      if (req.method !== 'POST' && req.method !== 'OPTIONS') return refuse(res, 405, 'method not allowed')
      if (req.method === 'POST') {
        // colyseus.js siempre declara la longitud; sin ella no se puede acotar y no se acepta
        if (!(Number(req.headers['content-length']) <= maxBytes)) return refuse(res, 413, 'too large')
        const ip = requestIp(req)
        if (!requests.hit(ip)) return refuse(res, 429, 'Demasiados intentos. Esperá unos minutos.')
        if (action === 'create' && !created.hit(ip)) return refuse(res, 429, 'Se abrieron muchas salas desde tu conexión. Esperá unos minutos.')
      }
    }
    for (const listener of inner) listener.call(server, req, res)
  })
}
