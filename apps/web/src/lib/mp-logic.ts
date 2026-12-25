// Lógica pura del multijugador en el cliente (Fase 5 · Bloque 6). Sin React ni red.
// Las constantes de reacciones/códigos duplican las del servidor (apps/server/src/rooms/room-logic.ts);
// mp-logic.test.ts y room-logic.test.ts fijan los mismos valores para detectar desajustes.

export const REACTIONS = ['👏', '😅', '🌧️', '🌽'] as const
export const REACTION_LABELS: Record<(typeof REACTIONS)[number], string> = {
  '👏': 'Aplauso', '😅': 'Uy', '🌧️': 'Lluvia', '🌽': 'Cosecha',
}
export const REACTION_COOLDOWN_MS = 1500

export type ChatMode = 'free' | 'reactions'

// Sin O, I, 0, 1 (se dictan por teléfono).
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const ROOM_CODE_LENGTH = 6

export function normalizeRoomCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, '')
}

export function isRoomCode(s: string): boolean {
  return s.length === ROOM_CODE_LENGTH && [...s].every(c => ROOM_CODE_ALPHABET.includes(c))
}

/**
 * Saca el código (o el id de sala) de lo que el jugador escribe o pega:
 * "k7p2qx", " K7P-2QX ", "https://…/room/K7P2QX", "https://…/lobby?code=K7P2QX".
 * Devuelve '' si no hay nada utilizable.
 */
export function extractRoomRef(input: string): string {
  const raw = input.trim()
  if (!raw) return ''
  try {
    const u = new URL(raw)
    const q = u.searchParams.get('code')
    if (q) return normalizeRoomCode(q)
    const m = u.pathname.match(/\/room\/([^/]+)/)
    if (m?.[1]) return refFromSegment(decodeURIComponent(m[1]))
  } catch { /* no es URL: se trata como texto */ }
  return refFromSegment(raw)
}

// Un código corto se normaliza (mayúsculas, sin guiones); un id de sala largo se deja tal cual.
function refFromSegment(seg: string): string {
  const n = normalizeRoomCode(seg)
  return isRoomCode(n) ? n : seg.trim()
}

export function roomShareUrl(origin: string, code: string): string {
  return `${origin.replace(/\/$/, '')}/room/${code}`
}

export function whatsappShareLink(origin: string, code: string): string {
  const text = `¡Juega Agropoly conmigo! Entra aquí: ${roomShareUrl(origin, code)} (código ${code})`
  return `https://wa.me/?text=${encodeURIComponent(text)}`
}

// ── Temporizador de turno ───────────────────────────────────────────────────

export const TURN_OPTIONS: { seconds: number; label: string }[] = [
  { seconds: 0,   label: 'Sin límite' },
  { seconds: 60,  label: '60 s' },
  { seconds: 90,  label: '90 s' },
  { seconds: 120, label: '120 s' },
]

/** Segundos que faltan (redondeo hacia arriba). null si no hay temporizador. */
export function secondsLeft(deadline: number, clientNow: number, serverOffset: number): number | null {
  if (!deadline) return null
  return Math.max(0, Math.ceil((deadline - (clientNow + serverOffset)) / 1000))
}

export const LOW_TIME_SECONDS = 10

// ── Reconexión ──────────────────────────────────────────────────────────────

export const RECONNECT_INTERVAL_MS = 3000
/** Un poco menos que los 120 s que espera el servidor. */
export const RECONNECT_MAX_ATTEMPTS = 35

export function shouldReconnect(closeCode: number, intentional: boolean, hasToken: boolean): boolean {
  if (intentional || !hasToken) return false
  return closeCode !== 1000   // 1000 = salida voluntaria (consented)
}
