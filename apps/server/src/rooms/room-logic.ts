// Lógica pura de la sala multijugador (Fase 5 · Bloque 6): sin Colyseus, se prueba en node.
// La sala (GameRoom) solo orquesta; las decisiones de "qué hacer" viven aquí.

import { randomInt } from 'node:crypto'
import { TOKEN_IDS, type TokenId } from '@agropoly/game-engine'

// ─── Cupos y datos que manda el cliente ──────────────────────────────────────

export const MAX_PLAYERS = 6
export const MAX_SPECTATORS = 6

/** Lo que llega del cliente puede ser cualquier cosa: solo pasa texto corto y sin controles. */
export function parsePlayerName(v: unknown): string {
  if (typeof v !== 'string') return 'Jugador'
  // eslint-disable-next-line no-control-regex
  return v.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 20) || 'Jugador'
}

export function parseTokenId(v: unknown): TokenId {
  return (TOKEN_IDS as readonly unknown[]).includes(v) ? (v as TokenId) : 'maiz'
}

/** Monto de un intercambio: sin definir vale 0; lo que no sea un número se rechaza (null). */
export function parseMoney(v: unknown): number | null {
  if (v === undefined || v === null) return 0
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : null
}

// ─── Reacciones: lista cerrada (6.3) ─────────────────────────────────────────

/** Única lista de reacciones permitida: más segura para menores que el texto libre. */
export const REACTIONS = ['👏', '😅', '🌧️', '🌽'] as const
export type Reaction = (typeof REACTIONS)[number]

export function isAllowedReaction(v: unknown): v is Reaction {
  return typeof v === 'string' && (REACTIONS as readonly string[]).includes(v)
}

export type ChatMode = 'free' | 'reactions'

export function parseChatMode(v: unknown): ChatMode {
  return v === 'reactions' ? 'reactions' : 'free'
}

export const REACTION_COOLDOWN_MS = 1500

/** Limitador simple por clave (jugador): una acción cada `ms`. */
export class RateLimiter {
  private last = new Map<string, number>()
  constructor(private readonly ms: number) {}
  allow(key: string, now: number): boolean {
    const prev = this.last.get(key)
    if (prev !== undefined && now - prev < this.ms) return false
    this.last.set(key, now)
    return true
  }
  forget(key: string): void { this.last.delete(key) }
}

// ─── Temporizador de turno (6.1) ─────────────────────────────────────────────

export const MIN_TURN_SECONDS = 30
export const MAX_TURN_SECONDS = 180

/** 0 = sin temporizador (por defecto). Si no, entre 30 y 180 s. */
export function parseTurnSeconds(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) return 0
  return Math.min(MAX_TURN_SECONDS, Math.max(MIN_TURN_SECONDS, Math.round(v)))
}

const MAX_TURN_LIMIT = 100

/** Turnos por jugador; 0 (o cualquier cosa rara) = sin límite. */
export function parseTurnLimit(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 1) return 0
  return Math.min(MAX_TURN_LIMIT, Math.floor(v))
}

/** Espera antes de que el piloto actúe por un ausente, para que los demás vean qué pasa. */
export const AUTO_DELAY_MS = 1500
/** Tiempo máximo para responder un intercambio cuando hay temporizador. */
export const TRADE_SECONDS = 45
/** Sin temporizador hay más calma, pero una oferta sin respuesta no puede trabar la sala. */
export const TRADE_SECONDS_NO_TIMER = 90

// ─── Piloto automático seguro (6.1 / 6.2) ────────────────────────────────────

export type AutoAction =
  | 'roll_dice' | 'skip_buy' | 'confirm_rent' | 'confirm_tax' | 'confirm_debt' | 'draw_card'
  | 'apply_card' | 'roll_for_jail' | 'end_turn' | 'pass_auction' | 'reject_trade'

/**
 * Acciones que el piloto SÍ puede hacer. Ninguna compra, construye, puja, paga multas
 * voluntarias ni acepta intercambios: solo avanza el turno y cumple lo obligatorio que
 * las reglas imponen (renta, impuesto, deudas y efecto de la carta). Si para un pago
 * obligatorio no alcanza el efectivo, vende o hipoteca lo necesario antes que dejar quebrar.
 */
export const SAFE_AUTO_ACTIONS: readonly AutoAction[] = [
  'roll_dice', 'skip_buy', 'confirm_rent', 'confirm_tax', 'confirm_debt', 'draw_card',
  'apply_card', 'roll_for_jail', 'end_turn', 'pass_auction', 'reject_trade',
]

/** Mensajes que el piloto NUNCA envía por nadie (gastan fomentos por decisión propia). */
export const NEVER_AUTO_MESSAGES: readonly string[] = [
  'confirm_buy', 'build', 'place_bid', 'unmortgage', 'pay_jail_fine', 'propose_trade', 'accept_trade',
]

/** Qué hace el piloto en cada etapa del turno de quien está actuando. */
export function safeAutoAction(pending: string, hasAuction: boolean): AutoAction | null {
  if (hasAuction) return 'pass_auction'
  switch (pending) {
    case 'roll':       return 'roll_dice'
    case 'buy':        return 'skip_buy'       // no compra: la propiedad pasa a subasta entre los demás
    case 'pay_rent':   return 'confirm_rent'   // obligatorio
    case 'pay_tax':    return 'confirm_tax'    // obligatorio
    case 'pay_debt':   return 'confirm_debt'   // obligatorio
    case 'cosecha':
    case 'riesgo':     return 'draw_card'
    case 'apply_card': return 'apply_card'     // el efecto de la carta es obligatorio
    case 'jail_choice': return 'roll_for_jail' // tira dados; no paga la multa por decisión propia
    case 'end':        return 'end_turn'
    default:           return null             // game_over, auction sin subasta, etc.
  }
}

export interface AutopilotInput {
  now: number
  /** Cuándo empezó esta etapa (cambió de quien actúa o de pendiente). */
  stepSince: number
  /** Límite de la etapa (ms epoch); 0 si no hay temporizador. */
  deadline: number
  /** ¿Quien debe actuar está conectado? */
  actorConnected: boolean
  pending: string
  hasAuction: boolean
}

export interface AutopilotPlan { action: AutoAction; reason: 'absent' | 'timeout' }

/** Decide si el piloto debe actuar ahora y con qué. null = esperar. */
export function planAutopilot(i: AutopilotInput): AutopilotPlan | null {
  const action = safeAutoAction(i.pending, i.hasAuction)
  if (!action) return null
  if (!i.actorConnected) {
    return i.now - i.stepSince >= AUTO_DELAY_MS ? { action, reason: 'absent' } : null
  }
  if (i.deadline > 0 && i.now >= i.deadline) return { action, reason: 'timeout' }
  return null
}

/** Un intercambio pendiente se rechaza si quien debe responder está ausente o se agota el plazo. */
export function planTradeResponse(i: {
  now: number; since: number; responderConnected: boolean; turnSeconds: number
}): AutoAction | null {
  if (!i.responderConnected) return i.now - i.since >= AUTO_DELAY_MS ? 'reject_trade' : null
  const seconds = i.turnSeconds > 0 ? Math.min(i.turnSeconds, TRADE_SECONDS) : TRADE_SECONDS_NO_TIMER
  return i.now - i.since >= seconds * 1000 ? 'reject_trade' : null
}

/** Clave de la etapa actual: cambia cuando alguien avanza el juego, y entonces se reinicia el plazo. */
export function stepKey(p: {
  phase: string; turnCount: number; currentPlayerIndex: number; pending: string
  auctionBidderId: string; gameNumber: number; tradeKey?: string
}): string {
  return [p.gameNumber, p.phase, p.turnCount, p.currentPlayerIndex, p.pending, p.auctionBidderId, p.tradeKey ?? ''].join('|')
}

export function deadlineFor(now: number, turnSeconds: number): number {
  return turnSeconds > 0 ? now + turnSeconds * 1000 : 0
}

// ─── Ausencias y reconexión (6.2) ────────────────────────────────────────────

/** Tiempo que se espera a que vuelva alguien que perdió la conexión. */
export const RECONNECT_SECONDS = 120

// ─── Código de sala corto (6.4) ──────────────────────────────────────────────

// Sin O, I, 0, 1 para no confundirlos al dictar el código por teléfono.
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const ROOM_CODE_LENGTH = 6

export function generateRoomCode(rng: () => number = () => randomInt(1_000_000) / 1_000_000): string {
  let out = ''
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    out += ROOM_CODE_ALPHABET[Math.floor(rng() * ROOM_CODE_ALPHABET.length)]
  }
  return out
}

/** Limpia lo que el jugador escribe o pega: mayúsculas, sin espacios ni símbolos. */
export function normalizeRoomCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, '')
}

export function isRoomCode(s: string): boolean {
  return s.length === ROOM_CODE_LENGTH && [...s].every(c => ROOM_CODE_ALPHABET.includes(c))
}

// ─── Revancha (6.4) ──────────────────────────────────────────────────────────

/** La revancha empieza cuando todos los jugadores conectados la pidieron (y hay al menos 2). */
export function rematchReady(votes: readonly string[], connectedPlayerIds: readonly string[]): boolean {
  if (connectedPlayerIds.length < 2) return false
  return connectedPlayerIds.every(id => votes.includes(id))
}

// ── Reparto de salas cuando el servidor está lleno ───────────────────────────

export interface RoomSlot {
  ip: string          // desde dónde se abrió
  createdAt: number
  lastUse: number     // última jugada de una persona, o última vez que entró alguien
  inPlay: boolean     // partida en curso con jugadas de personas (ver isInPlay)
}

const NEWBORN_MS = 3000
const IN_PLAY_MS = 3 * 60_000
const IN_PLAY_MOVES = 10
/** Hasta aquí llega un aula entera: a esa conexión no se le corta una partida en curso. */
export const SPARED_ROOMS = 20

/**
 * ¿Hay gente jugando de verdad? No alcanza con dos pestañas conectadas ni con los turnos que
 * avanza el piloto automático: cuentan las jugadas válidas que mandó alguien.
 */
export const isInPlay = (connected: number, moves: number, lastUse: number, now: number): boolean =>
  connected >= 2 && moves >= IN_PLAY_MOVES && now - lastUse < IN_PLAY_MS

/**
 * Qué sala cerrar para que entre una nueva. Sale de la conexión que MÁS salas tiene, y solo si aun
 * así le quedan al menos tantas como a quien pide: quien quiera llenar el servidor desde varias
 * conexiones se quita lugar a sí mismo. Entre las que tienen pocas (hasta SPARED_ROOMS) da igual
 * cuántas sean: se cierra la que lleva más tiempo sin usarse. null = ninguna, no se abre otra.
 */
export function pickRoomToClose<T extends RoomSlot>(rooms: Iterable<T>, openerIp: string, now: number): T | null {
  const all = [...rooms]
  const count = new Map<string, number>()
  for (const r of all) count.set(r.ip, (count.get(r.ip) ?? 0) + 1)
  const held = (r: T) => count.get(r.ip)!
  const weight = (r: T) => Math.max(held(r), SPARED_ROOMS)
  const mine = (count.get(openerIp) ?? 0) + 1
  return all
    .filter(r => held(r) > mine && now - r.createdAt >= NEWBORN_MS && !(r.inPlay && held(r) <= SPARED_ROOMS))
    .sort((a, b) => weight(b) - weight(a) || Number(a.inPlay) - Number(b.inPlay) || a.lastUse - b.lastUse)[0] ?? null
}
