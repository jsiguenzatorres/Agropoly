import { Hono } from 'hono'
import { leaderboard } from '../db'
import { intParam } from '../lib/client-ip'

const app = new Hono()

app.get('/', c => c.json({ leaderboard: leaderboard(intParam(c.req.query('limit'), 20, 1, 100)) }))

export default app
