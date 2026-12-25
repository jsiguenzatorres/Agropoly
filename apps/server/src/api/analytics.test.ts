import { describe, it, expect, vi } from 'vitest'

vi.hoisted(() => { process.env.ADMIN_PASSWORD = 'clave-de-prueba' })
vi.mock('../db', () => ({
  insertEvents:     vi.fn(),
  analyticsSummary: () => ({ totalSessions: 3 }),
  recentEvents:     () => [],
  getAllHistorias:  () => [],
  getHistoria:      () => null,
  updateHistoria:   vi.fn(),
}))

import analytics from './analytics'
import historias from './historias'

const json = { 'Content-Type': 'application/json' }
const login = (password: string) =>
  historias.request('/admin/login', { method: 'POST', headers: { ...json, 'x-forwarded-proto': 'https' }, body: JSON.stringify({ password }) })

describe('acceso al panel de datos', () => {
  it('sin sesión no entrega ni el resumen ni los eventos', async () => {
    expect((await analytics.request('/summary')).status).toBe(401)
    expect((await analytics.request('/events')).status).toBe(401)
  })

  it('las partidas pueden seguir enviando eventos sin contraseña', async () => {
    const res = await analytics.request('/', { method: 'POST', headers: json, body: JSON.stringify({ events: [] }) })
    expect(res.status).toBe(200)
  })

  it('con la contraseña correcta entrega el resumen y al salir deja de hacerlo', async () => {
    expect((await login('otra')).status).toBe(401)
    const res = await login('clave-de-prueba')
    expect(res.status).toBe(200)
    const headers = { Cookie: (res.headers.get('set-cookie') ?? '').split(';')[0] }
    expect((await analytics.request('/summary', { headers })).status).toBe(200)
    await historias.request('/admin/logout', { method: 'POST', headers })
    expect((await analytics.request('/summary', { headers })).status).toBe(401)
  })
})
