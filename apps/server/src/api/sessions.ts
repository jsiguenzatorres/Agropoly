// Guarda las partidas jugadas solo (las en línea las guarda la sala). Cualquiera puede llamar a
// esta ruta, así que todo se valida; y como se juega en el navegador, no entran al marcador.

import { Hono } from 'hono'
import { z } from 'zod'
import { TOKEN_IDS } from '@agropoly/game-engine'
import { saveSession } from '../db'
import { createLimiter } from '../lib/rate-limit'
import { clientIp } from '../lib/client-ip'

const app = new Hono()

const name  = z.string().min(1).max(40)
const count = (max: number) => z.number().int().min(0).max(max)
const money = z.number().min(-10_000_000).max(10_000_000)   // zod ya rechaza Infinity y NaN
const time  = z.number().int().min(0).max(8_640_000_000_000_000)

const resultSchema = z.object({
  rank:          z.number().int().min(1).max(6),
  name,
  tokenId:       z.enum(TOKEN_IDS),
  isAI:          z.boolean(),
  balanceFinal:  money,
  netWorthFinal: money,
  properties:    count(60),
  houses:        count(300),
  hotels:        count(60),
  bankrupt:      z.boolean(),
  isWinner:      z.boolean(),
})

const payloadSchema = z.object({
  session: z.object({
    id:              z.string().regex(/^[A-Za-z0-9_-]{1,64}$/),
    startedAt:       time,
    endedAt:         time,
    mode:            z.enum(['solo', 'multi']),
    educationalMode: z.boolean().default(false),
    turnCount:       count(100_000),
    winnerName:      name.nullable(),
  }),
  results: z.array(resultSchema).min(1).max(6)
    .refine(list => list.filter(r => r.isWinner).length <= 1, 'un solo ganador')
    .refine(list => new Set(list.map(r => r.rank)).size === list.length, 'puestos repetidos'),
})

const perIp = createLimiter(60, 60_000)

app.post('/', async c => {
  const parsed = payloadSchema.safeParse(await c.req.json().catch(() => null))
  if (!parsed.success) return c.json({ error: 'invalid payload' }, 400)
  const { session, results } = parsed.data
  if (session.mode === 'multi') {
    return c.json({ error: 'multi sessions are persisted server-side, not via HTTP' }, 403)
  }
  if (!perIp.hit(clientIp(c))) return c.json({ error: 'too many requests' }, 429)
  try {
    // El prefijo evita que el navegador ocupe el id de una sala
    saveSession({ session: { ...session, id: `solo:${session.id}` }, results })
    return c.json({ ok: true, id: session.id })
  } catch (e) {
    if (String((e as { code?: string }).code).startsWith('SQLITE_CONSTRAINT')) {
      return c.json({ error: 'session already saved' }, 409)
    }
    console.error('[sessions] insert failed:', (e as Error).message)
    return c.json({ error: 'insert failed' }, 500)
  }
})

export default app
