// Dirección de quien hace la petición, para los cupos.

import type { Context } from 'hono'
import type { IncomingMessage } from 'node:http'
import { getConnInfo } from '@hono/node-server/conninfo'

const LOOPBACK = /^(::1$|127\.|::ffff:127\.)/

export const isLoopback = (ip: string): boolean => LOOPBACK.test(ip)

/** X-Real-IP solo se cree cuando la conexión llega del Nginx de la misma máquina. */
export function pickIp(remote: string | undefined, realIp: string | undefined): string {
  if (remote && isLoopback(remote) && realIp) return realIp
  return remote ?? 'desconocida'
}

export function clientIp(c: Context): string {
  let remote: string | undefined
  try { remote = getConnInfo(c).remote.address } catch { /* en las pruebas no hay conexión */ }
  return pickIp(remote, c.req.header('x-real-ip'))
}

/** Lo mismo para una petición que no pasa por Hono (salas y WebSocket). */
export function requestIp(req: IncomingMessage | undefined): string {
  const realIp = req?.headers['x-real-ip']
  return pickIp(req?.socket.remoteAddress, typeof realIp === 'string' ? realIp : undefined)
}

/** Convierte un parámetro de la dirección en un entero dentro de [min, max]. */
export function intParam(value: string | undefined, fallback: number, min: number, max: number): number {
  const n = Math.floor(Number(value ?? fallback))
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback
}
