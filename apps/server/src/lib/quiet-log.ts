// Registro con tope por minuto: lo que provoca cualquiera desde fuera (entrar, salir, conexiones
// rechazadas) no puede llenar el disco. Los fallos propios se anotan aparte, con console.error.

const MAX_LINES = 120
const MAX_CHARS = 500

export function createQuietLog(maxLines = MAX_LINES, out: Pick<Console, 'log' | 'error'> = console) {
  let minute = 0, lines = 0, skipped = 0
  const write = (to: (line: string) => void, args: unknown[]) => {
    const now = Math.floor(Date.now() / 60_000)
    if (now !== minute) {
      if (skipped) out.log(`[registro] ${skipped} líneas omitidas`)
      minute = now; lines = 0; skipped = 0
    }
    if (++lines > maxLines) { skipped++; return }
    to(args.map(String).join(' ').slice(0, MAX_CHARS))
  }
  const log   = (...args: unknown[]) => write(line => out.log(line), args)
  const error = (...args: unknown[]) => write(line => out.error(line), args)
  return { log, info: log, debug: log, trace: log, warn: error, error }
}

export const quietLog = createQuietLog()
