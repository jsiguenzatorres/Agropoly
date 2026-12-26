// Para el botón "Compartir el juego" cuando está abierto como localhost en la red interna.

import { Hono } from 'hono'
import { hostname, networkInterfaces } from 'node:os'
import { canSeeAddresses, lanAddresses } from '../lib/lan-address'
import { clientIp } from '../lib/client-ip'

const app = new Hono()

app.get('/', c => {
  if (!canSeeAddresses(clientIp(c), new URL(c.req.url).hostname, process.env.HOST)) {
    return c.json({ error: 'not found' }, 404)
  }
  c.header('Cache-Control', 'no-store')
  return c.json({ addresses: lanAddresses(networkInterfaces()), name: hostname() })
})

export default app
