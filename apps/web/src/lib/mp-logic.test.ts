import { describe, it, expect } from 'vitest'
import {
  REACTIONS, REACTION_COOLDOWN_MS, ROOM_CODE_ALPHABET, normalizeRoomCode, isRoomCode, extractRoomRef,
  roomShareUrl, whatsappShareLink, secondsLeft, TURN_OPTIONS, shouldReconnect, RECONNECT_INTERVAL_MS, RECONNECT_MAX_ATTEMPTS,
} from './mp-logic'

describe('mp-logic · constantes alineadas con el servidor', () => {
  it('reacciones y enfriamiento', () => {
    expect([...REACTIONS]).toEqual(['👏', '😅', '🌧️', '🌽'])
    expect(REACTION_COOLDOWN_MS).toBe(1500)
  })
  it('alfabeto sin caracteres confusos', () => {
    expect(ROOM_CODE_ALPHABET).toBe('ABCDEFGHJKLMNPQRSTUVWXYZ23456789')
  })
})

describe('mp-logic · códigos', () => {
  it('normaliza', () => {
    expect(normalizeRoomCode(' k7p-2qx ')).toBe('K7P2QX')
  })
  it('valida', () => {
    expect(isRoomCode('K7P2QX')).toBe(true)
    expect(isRoomCode('K7P')).toBe(false)
    expect(isRoomCode('K7O2')).toBe(false)
  })
  it('extrae de texto, enlaces y ids largos', () => {
    expect(extractRoomRef('k7p2qx')).toBe('K7P2QX')
    expect(extractRoomRef(' K7P-2QX ')).toBe('K7P2QX')
    expect(extractRoomRef('https://agropoly.app/room/k7p2qx')).toBe('K7P2QX')
    expect(extractRoomRef('https://agropoly.app/lobby?code=k7p2qx')).toBe('K7P2QX')
    expect(extractRoomRef('abcDEF123xyz')).toBe('abcDEF123xyz')   // id de sala largo: intacto
    expect(extractRoomRef('   ')).toBe('')
  })
  it('arma el enlace y el mensaje de WhatsApp', () => {
    expect(roomShareUrl('https://x.app/', 'K7P2QX')).toBe('https://x.app/room/K7P2QX')
    const w = whatsappShareLink('https://x.app', 'K7P2QX')
    expect(w.startsWith('https://wa.me/?text=')).toBe(true)
    expect(decodeURIComponent(w)).toContain('https://x.app/room/K7P2QX')
    expect(decodeURIComponent(w)).toContain('K7P2QX')
  })
})

describe('mp-logic · temporizador', () => {
  it('sin plazo no hay cuenta', () => { expect(secondsLeft(0, 5000, 0)).toBeNull() })
  it('redondea hacia arriba y no baja de 0', () => {
    expect(secondsLeft(10_000, 5_000, 0)).toBe(5)
    expect(secondsLeft(10_000, 9_001, 0)).toBe(1)
    expect(secondsLeft(10_000, 12_000, 0)).toBe(0)
  })
  it('corrige la diferencia de reloj con el servidor', () => {
    // el reloj del cliente va 3 s atrasado: offset = +3000
    expect(secondsLeft(10_000, 5_000, 3_000)).toBe(2)
  })
  it('opciones: primero "sin límite"', () => {
    expect(TURN_OPTIONS[0]).toEqual({ seconds: 0, label: 'Sin límite' })
    expect(TURN_OPTIONS.every(o => o.seconds === 0 || (o.seconds >= 30 && o.seconds <= 180))).toBe(true)
  })
})

describe('mp-logic · reconexión', () => {
  it('reintenta ante cortes, no ante salida voluntaria', () => {
    expect(shouldReconnect(1006, false, true)).toBe(true)
    expect(shouldReconnect(4000, false, true)).toBe(true)
    expect(shouldReconnect(1000, false, true)).toBe(false)
    expect(shouldReconnect(1006, true, true)).toBe(false)
    expect(shouldReconnect(1006, false, false)).toBe(false)
  })
  it('cubre casi toda la espera del servidor (120 s) sin pasarse', () => {
    const total = (RECONNECT_INTERVAL_MS * RECONNECT_MAX_ATTEMPTS) / 1000
    expect(total).toBeGreaterThan(90)
    expect(total).toBeLessThan(120)
  })
})
