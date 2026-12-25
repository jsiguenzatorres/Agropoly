// Unirse con el código dictado. Las salas no se publican en ninguna lista: hay que saberlo.

import { Hono } from 'hono'
import { GameRoom } from '../rooms/GameRoom'
import { normalizeRoomCode, isRoomCode } from '../rooms/room-logic'
import { createLimiter } from '../lib/rate-limit'
import { clientIp } from '../lib/client-ip'

const app = new Hono()

// Holgado para un aula detrás de una sola dirección: los errores de un alumno no deben dejar sin
// entrar a los demás. Con mil millones de códigos posibles, 300 intentos no sirven para adivinar.
const lookups = createLimiter(120, 60_000)
const misses  = createLimiter(300, 10 * 60_000)

app.get('/:code', c => {
  const ip = clientIp(c)
  if (!lookups.hit(ip) || misses.blocked(ip)) return c.json({ error: 'too many attempts' }, 429)
  const code = normalizeRoomCode(c.req.param('code'))
  const roomId = isRoomCode(code) ? GameRoom.roomIdByCode(code) : undefined
  if (!roomId) {
    misses.hit(ip)
    return c.json({ error: 'not found' }, 404)
  }
  return c.json({ roomId })
})

export default app
