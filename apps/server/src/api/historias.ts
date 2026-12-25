// Historias del Campo BFA endpoints — public read, protected write (ver admin-auth.ts).

import { Hono } from 'hono'
import { z } from 'zod'
import { getAllHistorias, getHistoria, updateHistoria } from '../db'
import { canSignIn, checkPassword, panelEnabled, startSession, endSession, isAdmin } from './admin-auth'
import { createLimiter } from '../lib/rate-limit'
import { clientIp } from '../lib/client-ip'

const app = new Hono()

// Intentos fallidos: por dirección y en total (por si vienen de muchas direcciones a la vez)
const WINDOW_MS = 15 * 60_000
const failuresByIp = createLimiter(8, WINDOW_MS)
const failures     = createLimiter(100, WINDOW_MS)

// ─── Public reads ─────────────────────────────────────────────────────────

app.get('/', c => {
  try {
    return c.json({ historias: getAllHistorias() })
  } catch (err) {
    console.error('[historias] list failed:', err)
    return c.json({ error: 'failed to load' }, 500)
  }
})

app.get('/:mascotaId', c => {
  const h = getHistoria(c.req.param('mascotaId'))
  if (!h) return c.json({ error: 'not found' }, 404)
  return c.json(h)
})

// ─── Admin auth ───────────────────────────────────────────────────────────

const loginSchema = z.object({ password: z.string().min(1).max(200) })

app.post('/admin/login', async c => {
  let body: unknown
  try { body = await c.req.json() } catch { return c.json({ error: 'invalid json' }, 400) }
  const parsed = loginSchema.safeParse(body)
  if (!parsed.success) return c.json({ error: 'password required' }, 400)
  if (!panelEnabled()) return c.json({ error: 'panel disabled' }, 503)
  if (!canSignIn(c)) return c.json({ error: 'encryption required' }, 403)
  // La revisión va después del último await: así no la esquivan muchos intentos simultáneos
  const ip = clientIp(c)
  if (failuresByIp.blocked(ip) || failures.blocked('*')) return c.json({ error: 'too many attempts' }, 429)
  if (!checkPassword(parsed.data.password)) {
    failuresByIp.hit(ip)
    failures.hit('*')
    // Constant-ish delay to slow brute force
    await new Promise(r => setTimeout(r, 600))
    return c.json({ error: 'invalid credentials' }, 401)
  }
  startSession(c)
  return c.json({ ok: true })
})

app.post('/admin/logout', c => {
  endSession(c)
  return c.json({ ok: true })
})

app.get('/admin/me', c => c.json({ authenticated: isAdmin(c) }))

// ─── Admin writes ─────────────────────────────────────────────────────────

const historiaSchema = z.object({
  mascotaId:        z.string().min(1).max(64),
  nombre:           z.string().max(80),
  rubro:            z.string().max(120),
  zona:             z.string().max(200),
  saludo:           z.string().max(500),
  origen:           z.string().max(2000),
  rubroDescripcion: z.string().max(2000),
  rubroStatLabel:   z.string().max(120),
  rubroStatValue:   z.string().max(120),
  rubroStatNote:    z.string().max(200),
  desafios:         z.array(z.string().max(200)).max(8),
  bfaProducto:      z.string().max(160),
  bfaDescripcion:   z.string().max(1000),
  retoJugador:      z.string().max(1000),
  pendingReview:    z.boolean(),
  tipo:             z.enum(['persona', 'mascota']).optional(),
  emoji:            z.string().max(8).optional(),
  narrador:         z.string().max(64).optional(),
})

app.put('/:mascotaId', async c => {
  if (!isAdmin(c)) return c.json({ error: 'unauthorized' }, 401)
  const mascotaId = c.req.param('mascotaId')
  if (!getHistoria(mascotaId)) return c.json({ error: 'mascota not found' }, 404)
  let body: unknown
  try { body = await c.req.json() } catch { return c.json({ error: 'invalid json' }, 400) }
  const parsed = historiaSchema.safeParse(body)
  if (!parsed.success) return c.json({ error: 'invalid payload', details: parsed.error.format() }, 400)
  if (parsed.data.mascotaId !== mascotaId) return c.json({ error: 'mascotaId mismatch' }, 400)
  try {
    updateHistoria(mascotaId, parsed.data)
    return c.json({ ok: true })
  } catch (err) {
    console.error('[historias] update failed:', err)
    return c.json({ error: 'update failed' }, 500)
  }
})

export default app
