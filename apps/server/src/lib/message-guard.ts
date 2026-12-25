// Primera revisión de cada mensaje de una sala, ANTES de que lo lea la librería.
//
// Un mensaje declara cuánto mide el nombre de su acción, y la librería lo cree: con una longitud
// falsa, 6 bytes la dejan armando un texto de 4 GB y todo el servidor deja de responder.

const JOIN = 10, LEAVE = 12, DATA = 13   // códigos del protocolo de Colyseus que usa la web
const FIXSTR = 0xa0                      // texto corto: 0xa0 + largo, de 1 a 31 letras

/** Los nombres de acción del juego son cortos y sin acentos (roll_dice, chat_msg…). */
export function isSaneMessage(bytes: ArrayLike<number> | undefined): boolean {
  const code = bytes?.[0]
  if (!bytes || code === undefined) return false
  if (code === JOIN || code === LEAVE) return true
  const length = (bytes[1] ?? 0) - FIXSTR
  if (code !== DATA || length < 1 || length > 31 || bytes.length < 2 + length) return false
  for (let i = 2; i < 2 + length; i++) {
    const letter = bytes[i]!
    if (letter < 0x21 || letter > 0x7e) return false
  }
  return true
}

/** Tope de mensajes por segundo de cada conexión. Jugando a mano no se pasa de unos pocos. */
export function createFlood(maxPerSecond: number) {
  const windows = new WeakMap<object, { since: number; used: number }>()
  return (client: object, now: number = Date.now()): boolean => {
    let w = windows.get(client)
    if (!w || now - w.since >= 1000) windows.set(client, w = { since: now, used: 0 })
    return ++w.used > maxPerSecond
  }
}
