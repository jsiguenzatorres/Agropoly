// API client for Historias del Campo BFA.
// Always sends credentials: 'include' so the admin httpOnly cookie travels
// across the dev origin boundary (web :5173 ↔ server :2567).

import { HISTORIAS_SEED, type Historia } from '@agropoly/shared-types'
import { API_BASE } from './server-url'

export type { Historia }

const API_URL = API_BASE + '/api/historias'

const fetchOpts: RequestInit = { credentials: 'include' }

/** Personas primero, mascotas después. */
function ordered(list: Historia[]): Historia[] {
  return [...list].sort((a, b) => Number(b.tipo === 'persona') - Number(a.tipo === 'persona'))
}

/**
 * Lo que BFA haya editado en el servidor; sin servidor (o sin conexión) las historias que trae la app,
 * para que la pantalla nunca quede vacía.
 */
export async function listHistorias(): Promise<Historia[]> {
  try {
    const res = await fetch(API_URL, { ...fetchOpts, signal: AbortSignal.timeout(4000) })
    if (res.ok) {
      const data = await res.json() as { historias: Historia[] }
      if (data.historias.length > 0) return ordered(data.historias)
    }
  } catch { /* servidor apagado o sin red */ }
  return ordered(HISTORIAS_SEED)
}

export async function getHistoria(mascotaId: string): Promise<Historia> {
  const res = await fetch(`${API_URL}/${mascotaId}`, fetchOpts)
  if (!res.ok) throw new Error(`get failed: ${res.status}`)
  return res.json() as Promise<Historia>
}

export type LoginResult = 'ok' | 'wrong' | 'wait' | 'off'

export async function adminLogin(password: string): Promise<LoginResult> {
  const res = await fetch(`${API_URL}/admin/login`, {
    ...fetchOpts,
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify({ password }),
  })
  if (res.ok) return 'ok'
  return res.status === 429 ? 'wait' : res.status === 503 ? 'off' : 'wrong'
}

export async function adminLogout(): Promise<void> {
  await fetch(`${API_URL}/admin/logout`, { ...fetchOpts, method: 'POST' })
}

export async function adminMe(): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/admin/me`, fetchOpts)
    if (!res.ok) return false
    const data = await res.json() as { authenticated: boolean }
    return data.authenticated
  } catch { return false }
}

export async function adminUpdateHistoria(h: Historia): Promise<boolean> {
  const res = await fetch(`${API_URL}/${h.mascotaId}`, {
    ...fetchOpts,
    method:  'PUT',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify(h),
  })
  return res.ok
}
