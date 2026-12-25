import { Hono } from 'hono'
import { leaderboard, recentSessions } from '../db'
import { intParam } from '../lib/client-ip'

const app = new Hono()

app.get('/', c => c.json({ leaderboard: leaderboard(intParam(c.req.query('limit'), 20, 1, 100)) }))

app.get('/recent', c => c.json({ sessions: recentSessions(intParam(c.req.query('limit'), 10, 1, 50)) }))

export default app
