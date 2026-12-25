import { describe, it, expect, vi, afterEach } from 'vitest'
import { HISTORIAS_PERSONAS } from '@agropoly/shared-types'
import { listHistorias } from './historias-api'

afterEach(() => vi.unstubAllGlobals())

describe('Historias del Campo', () => {
  it('sin servidor muestra las historias que trae la app, con las personas primero', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('sin red')))
    const list = await listHistorias()
    expect(list.slice(0, 5).map(h => h.tipo)).toEqual(Array(5).fill('persona'))
    expect(list.length).toBeGreaterThan(5)
  })
  it('hay 5 personas, completas y marcadas como pendientes de validación', () => {
    expect(HISTORIAS_PERSONAS).toHaveLength(5)
    expect(new Set(HISTORIAS_PERSONAS.map(h => h.mascotaId)).size).toBe(5)
    for (const h of HISTORIAS_PERSONAS) {
      expect(h.pendingReview).toBe(true)
      expect(h.desafios).toHaveLength(4)
      expect(h.bfaProducto && h.retoJugador && h.saludo).toBeTruthy()
    }
  })
})
