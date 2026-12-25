// Protecciones HTTP que valen igual detrás de Nginx que en la red interna.

import type { MiddlewareHandler } from 'hono'
import type { IncomingMessage, Server, ServerResponse } from 'node:http'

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

/**
 * Colyseus atiende /matchmake por fuera de Hono y lee el cuerpo sin ningún tope. Esto se pone
 * delante: rechaza otros sitios web, métodos raros y cuerpos grandes. Se llama después de crear
 * el servidor de Colyseus, que es quien registra sus propios manejadores.
 */
export function guardMatchmaking(server: Server, maxBytes: number, allowed: readonly string[]): void {
  const inner = server.listeners('request') as Array<(req: IncomingMessage, res: ServerResponse) => void>
  server.removeAllListeners('request')
  const refuse = (res: ServerResponse, status: number) => {
    res.writeHead(status, { Connection: 'close' })
    res.end()
  }
  server.on('request', (req: IncomingMessage, res: ServerResponse) => {
    if (req.url?.includes('/matchmake')) {
      const origin = req.headers.origin
      if (origin && !isAllowedOrigin(origin, req.headers.host, allowed)) return refuse(res, 403)
      if (!['GET', 'POST', 'OPTIONS'].includes(req.method ?? '')) return refuse(res, 405)
      // colyseus.js siempre declara la longitud; sin ella no se puede acotar y no se acepta
      const length = Number(req.headers['content-length'])
      if (req.method === 'POST' && !(length <= maxBytes)) return refuse(res, 413)
    }
    for (const listener of inner) listener.call(server, req, res)
  })
}
