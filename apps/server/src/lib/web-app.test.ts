import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { Hono } from 'hono'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { mountWeb } from './web-app'

let dir: string
const app = new Hono()
app.get('/api/leaderboard', c => c.json([]))

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'agropoly-web-'))
  mkdirSync(join(dir, 'assets'))
  writeFileSync(join(dir, 'index.html'), '<h1>AGROPOLY</h1>')
  writeFileSync(join(dir, 'assets', 'app-abc.js'), 'export {}')
  expect(mountWeb(app, dir)).toBe(true)
})
afterAll(() => rmSync(dir, { recursive: true, force: true }))

describe('la web servida por el mismo servidor', () => {
  it('entrega los archivos, con caché larga solo para los que llevan huella', async () => {
    const js = await app.request('/assets/app-abc.js')
    expect(js.headers.get('content-type')).toContain('javascript')
    expect(js.headers.get('cache-control')).toContain('immutable')
    expect((await app.request('/')).headers.get('cache-control')).toBe('no-cache')
  })

  it('las rutas de la web abren al recargar', async () => {
    for (const path of ['/lobby', '/room/abc', '/admin/historias']) {
      expect(await (await app.request(path)).text()).toContain('AGROPOLY')
    }
  })

  it('no tapa la API ni inventa archivos que no existen', async () => {
    expect(await (await app.request('/api/leaderboard')).json()).toEqual([])
    expect((await app.request('/api/no-existe')).status).toBe(404)
    expect((await app.request('/assets/viejo-123.js')).status).toBe(404)
    expect((await app.request('/..%5C..%5Cpackage.json')).status).toBe(404)
  })

  it('sin web compilada no monta nada', () => {
    expect(mountWeb(new Hono(), join(dir, 'no-hay'))).toBe(false)
  })
})
