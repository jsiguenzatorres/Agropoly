// Acceso del equipo BFA (editor de historias y panel de datos): una sola contraseña y una cookie
// httpOnly con un token en memoria que vence a las 24 h. Al reiniciar el servidor hay que volver
// a entrar; alcanza para el puñado de personas de BFA que lo usan.

import type { Context, MiddlewareHandler } from 'hono'
import { getCookie, setCookie, deleteCookie } from 'hono/cookie'
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { clientIp, isLoopback } from '../lib/client-ip'

// Sin contraseña fija en el código (el repositorio es público). Si no viene por variable de
// entorno: en la red interna se genera una temporal y se muestra en la ventana; en el VPS
// (ADMIN_TEMP_PASSWORD=0) el panel queda apagado, para que no quede escrita en ningún registro.
const temporary = process.env.ADMIN_TEMP_PASSWORD !== '0'
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || (temporary ? randomBytes(9).toString('base64url') : '')
if (!process.env.VITEST) {
  if (!process.env.ADMIN_PASSWORD) {
    console.log(temporary
      ? `[admin] ADMIN_PASSWORD sin definir. Contraseña temporal: ${ADMIN_PASSWORD}`
      : '[admin] ADMIN_PASSWORD sin definir: el panel queda desactivado.')
  } else if (ADMIN_PASSWORD.length < 12) {
    console.warn('[admin] ADMIN_PASSWORD es corta: usá 16 caracteres o más.')
  }
}
const digest = (s: string) => createHash('sha256').update(s).digest()
const COOKIE_NAME = 'agropoly_admin'
const SESSION_MS  = 24 * 60 * 60 * 1000

const sessions = new Map<string, number>()  // token → expiresAt

export const panelEnabled = (): boolean => ADMIN_PASSWORD !== ''

// Directo por HTTPS, o detrás de Nginx
const isEncrypted = (c: Context): boolean =>
  c.req.header('x-forwarded-proto') === 'https' || c.req.url.startsWith('https:')

/**
 * En la red interna sin certificado, la contraseña y la cookie viajarían a la vista de cualquiera
 * en la red: el panel solo se abre desde la misma computadora del servidor.
 */
export const canSignIn = (c: Context): boolean => isEncrypted(c) || isLoopback(clientIp(c))

export function checkPassword(password: string): boolean {
  return panelEnabled() && timingSafeEqual(digest(password), digest(ADMIN_PASSWORD))
}

export function startSession(c: Context): void {
  const token = randomBytes(32).toString('base64url')
  sessions.set(token, Date.now() + SESSION_MS)
  setCookie(c, COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'Lax',
    // Por HTTP (solo desde la misma computadora) no puede ser segura o el navegador la descarta
    secure:   isEncrypted(c),
    maxAge:   SESSION_MS / 1000,
    path:     '/',
  })
}

export function endSession(c: Context): void {
  const token = getCookie(c, COOKIE_NAME)
  if (token) sessions.delete(token)
  deleteCookie(c, COOKIE_NAME, { path: '/' })
}

export function isAdmin(c: Context): boolean {
  const token = getCookie(c, COOKIE_NAME)
  if (!token) return false
  const exp = sessions.get(token)
  if (!exp || exp < Date.now()) {
    if (exp) sessions.delete(token)
    return false
  }
  return true
}

export const requireAdmin: MiddlewareHandler = async (c, next) => {
  if (!isAdmin(c)) return c.json({ error: 'unauthorized' }, 401)
  await next()
}
