import { Client, Room } from 'colyseus.js'
import { isRoomCode, normalizeRoomCode, type ChatMode } from './mp-logic'
import { API_BASE, WS_URL } from './server-url'

const SERVER_URL = WS_URL
const ROOM_NAME = 'game_room'

let _client: Client | null = null
export function colyseusClient(): Client {
  if (!_client) _client = new Client(SERVER_URL)
  return _client
}

export interface RoomJoinOptions {
  name: string
  tokenId: string
  educationalMode?: boolean
  spectator?: boolean
  /** Solo al crear la sala: 0 = sin límite; si no, 30–180 s. */
  turnSeconds?: number
  chatMode?: ChatMode
  /** Solo al crear la sala: turnos por jugador; 0 = sin límite. */
  turnLimit?: number
}

export async function createRoom(opts: RoomJoinOptions): Promise<Room> {
  return await colyseusClient().create(ROOM_NAME, opts)
}

export async function joinRoomById(roomId: string, opts: RoomJoinOptions): Promise<Room> {
  return await colyseusClient().joinById(roomId, opts)
}

/** Une por código corto (K7P2QX); si lo escrito no parece código, lo trata como id de sala. */
export async function joinRoomByCode(ref: string, opts: RoomJoinOptions): Promise<Room> {
  const code = normalizeRoomCode(ref)
  if (!isRoomCode(code)) return joinRoomById(ref.trim(), opts)
  // Las salas no se listan: se le pregunta al servidor por este código
  const res = await fetch(`${API_BASE}/api/rooms/${code}`)
  if (res.status === 429) throw new Error('Demasiados intentos. Esperá unos minutos.')
  if (!res.ok) throw new Error('No encontramos esa sala. Revisa el código.')
  const { roomId } = await res.json() as { roomId: string }
  return joinRoomById(roomId, opts)
}

// ── Reconexión ───────────────────────────────────────────────────────────────
// sessionStorage (no localStorage): sobrevive a recargar la pestaña, no a cerrarla.

const TOKEN_KEY = 'agropoly:mp-reconnect'

export function saveReconnectToken(room: Room): void {
  try { sessionStorage.setItem(TOKEN_KEY, room.reconnectionToken) } catch { /* modo privado */ }
}
export function readReconnectToken(): string | null {
  try { return sessionStorage.getItem(TOKEN_KEY) } catch { return null }
}
export function clearReconnectToken(): void {
  try { sessionStorage.removeItem(TOKEN_KEY) } catch { /* nada */ }
}

export async function reconnectRoom(token: string): Promise<Room> {
  return await colyseusClient().reconnect(token)
}
