// Compartir la tarjeta: Web Share API con archivo → solo texto → descarga + copiar.
// Nunca lanza error: devuelve el resultado para que la pantalla muestre el mensaje.

export type ShareOutcome = 'shared-image' | 'shared-text' | 'downloaded' | 'cancelled' | 'failed'

export interface ShareNavigator {
  share?: (data: { files?: File[]; title?: string; text?: string }) => Promise<void>
  canShare?: (data: { files?: File[] }) => boolean
  clipboard?: { writeText: (text: string) => Promise<void> }
}

export interface ShareDeps {
  nav: ShareNavigator
  download: (blob: Blob, filename: string) => void
}

export interface ShareRequest {
  blob: Blob
  text: string
  title: string
  filename: string
}

function isAbort(e: unknown): boolean {
  return typeof e === 'object' && e !== null && (e as { name?: string }).name === 'AbortError'
}

export function browserShareDeps(): ShareDeps {
  return {
    nav: navigator as unknown as ShareNavigator,
    download: (blob, filename) => {
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
    },
  }
}

export async function shareResult(req: ShareRequest, deps: ShareDeps = browserShareDeps()): Promise<ShareOutcome> {
  const { nav } = deps
  try {
    const file = new File([req.blob], req.filename, { type: req.blob.type || 'image/jpeg' })
    if (nav.share && nav.canShare?.({ files: [file] })) {
      try {
        await nav.share({ files: [file], title: req.title, text: req.text })
        return 'shared-image'
      } catch (e) {
        if (isAbort(e)) return 'cancelled'
        // otro error: se intenta el siguiente método
      }
    }
    if (nav.share) {
      try {
        await nav.share({ title: req.title, text: req.text })
        return 'shared-text'
      } catch (e) {
        if (isAbort(e)) return 'cancelled'
      }
    }
    try { await nav.clipboard?.writeText(req.text) } catch { /* sin permiso de portapapeles */ }
    deps.download(req.blob, req.filename)
    return 'downloaded'
  } catch {
    return 'failed'
  }
}

export const SHARE_MESSAGES: Record<ShareOutcome, string> = {
  'shared-image': '¡Compartido!',
  'shared-text': '¡Compartido (solo texto)!',
  downloaded: 'Imagen descargada y texto copiado',
  cancelled: '',
  failed: 'No se pudo compartir. Intentá de nuevo.',
}
