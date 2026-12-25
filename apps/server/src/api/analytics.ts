// Analytics endpoints — accepts batched events from the client, exposes
// aggregated KPIs and a recent-event timeline for the dashboard.
// Enviar eventos es libre (lo hace cada partida); leerlos pide la contraseña del equipo BFA.

import { Hono } from 'hono'
import { z } from 'zod'
import { insertEvents, analyticsSummary, recentEvents, pruneData } from '../db'
import { requireAdmin } from './admin-auth'
import { createLimiter } from '../lib/rate-limit'
import { clientIp, intParam } from '../lib/client-ip'

const app = new Hono()

/** Lista cerrada: los que manda la web y los que el panel sabe contar. */
export const EVENT_TYPES = [
  'game_started', 'game_ended', 'card_revealed', 'bankruptcy', 'trade_completed', 'concept_learned',
  'share_card_generated', 'share_card_shared', 'fx_settings_changed', 'fx_fps_probe',
  'daily_challenge_started', 'daily_challenge_completed',
  'learning_report', 'learning_check', 'learning_commitment',
] as const

const MAX_PAYLOAD_CHARS = 2048
const scalar = z.union([z.string().max(200), z.number(), z.boolean(), z.null()])

// Datos planos (a lo sumo una lista de valores sueltos): nada anidado que rompa las consultas
const payloadSchema = z.record(z.string().max(40), z.union([scalar, z.array(scalar).max(12)]))
  .refine(p => JSON.stringify(p).length <= MAX_PAYLOAD_CHARS, 'payload demasiado grande')

const eventSchema = z.object({
  ts:        z.number().int().positive(),
  sessionId: z.string().max(64).nullable().optional(),
  userName:  z.string().max(64).nullable().optional(),
  type:      z.enum(EVENT_TYPES),
  payload:   payloadSchema.nullable().optional(),
})

const batchSchema = z.object({
  events: z.array(z.unknown()).max(100),
})

const perIp = createLimiter(5000, 10 * 60_000)   // eventos por dirección cada 10 minutos
const PRUNE_EVERY = 5000
let sincePrune = 0

/** Los eventos pueden llegar tarde (cola sin conexión), pero no del futuro ni de hace meses. */
function plausibleTime(ts: number, now: number): number {
  return ts > now + 5 * 60_000 || ts < now - 30 * 24 * 3600_000 ? now : ts
}

// POST /api/analytics — batch insert events
app.post('/', async c => {
  let body: unknown
  try { body = await c.req.json() } catch { return c.json({ error: 'invalid json' }, 400) }
  const parsed = batchSchema.safeParse(body)
  if (!parsed.success) return c.json({ error: 'invalid payload' }, 400)
  if (!perIp.hit(clientIp(c), parsed.data.events.length)) return c.json({ error: 'too many events' }, 429)

  // Un evento malo se descarta sin rechazar el lote: si no, el navegador lo reenviaría para siempre
  const now = Date.now()
  const events = parsed.data.events.flatMap(raw => {
    const event = eventSchema.safeParse(raw)
    return event.success ? [{ ...event.data, ts: plausibleTime(event.data.ts, now) }] : []
  })
  try {
    insertEvents(events)
    sincePrune += events.length
    if (sincePrune >= PRUNE_EVERY) { sincePrune = 0; pruneData() }
    return c.json({ ok: true, count: events.length })
  } catch (err) {
    console.error('[analytics] insert failed:', (err as Error).message)
    return c.json({ error: 'insert failed' }, 500)
  }
})

// GET /api/analytics/summary?from=…&to=…
app.get('/summary', requireAdmin, c => {
  const from = Number(c.req.query('from') ?? 0)
  const to   = Number(c.req.query('to')   ?? Date.now())
  if (Number.isNaN(from) || Number.isNaN(to)) return c.json({ error: 'invalid range' }, 400)
  return c.json(analyticsSummary(from, to))
})

// GET /api/analytics/events?from=…&to=…&limit=100
app.get('/events', requireAdmin, c => {
  const from  = Number(c.req.query('from') ?? 0)
  const to    = Number(c.req.query('to')   ?? Date.now())
  const limit = intParam(c.req.query('limit'), 100, 1, 500)
  if (Number.isNaN(from) || Number.isNaN(to)) return c.json({ error: 'invalid range' }, 400)
  return c.json(recentEvents(from, to, limit))
})

export default app
