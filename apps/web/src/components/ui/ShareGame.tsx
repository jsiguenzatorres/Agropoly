import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { API_BASE } from '../../lib/server-url'
import { copyText } from '../../lib/clipboard'
import { SHARE_TEXT, isLocalHost, isPrivateHost, shareUrls, whatsappUrl, type Network } from '../../lib/share-game'

// Ventana para pasarle el juego a otra persona: enlace, copiar, el compartir del celular y WhatsApp.

export function ShareGame({ onClose }: { onClose: () => void }) {
  const local = isLocalHost(location.hostname)
  const [network, setNetwork] = useState<Network | null>(null)
  const [loading, setLoading] = useState(local)
  const [choice, setChoice] = useState(0)
  const [copied, setCopied] = useState<boolean | null>(null)

  useEffect(() => {
    if (!local) return
    const abort = new AbortController()
    fetch(`${API_BASE}/api/network`, { signal: abort.signal })
      .then(res => (res.ok ? res.json() as Promise<Network> : null))
      .then(data => { setNetwork(Array.isArray(data?.addresses) ? data : null); setLoading(false) })
      .catch(() => { if (!abort.signal.aborted) setLoading(false) })
    return () => abort.abort()
  }, [local])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const urls = shareUrls(location, network)
  const url = urls[choice] ?? urls[0]
  const inside = !!url && isPrivateHost(new URL(url).hostname)

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-6 bg-black/70 overflow-y-auto"
      role="dialog" aria-modal="true" aria-labelledby="share-title" onClick={onClose}
    >
      <div className="w-full max-w-sm my-auto p-5 flex flex-col gap-3 text-center rounded-2xl border border-white/10 bg-bfa-dark shadow-2xl" onClick={e => e.stopPropagation()}>
        <img
          src="/bfa/familia-bfa.webp" width={720} height={809}
          alt="Jugando se aprende, ahorrando se cosecha. Educación Financiera BFA"
          className="mx-auto h-auto w-[min(100%,32vh)] rounded-xl"
        />
        <p id="share-title" className="font-display text-bfa-gold-500 text-lg">Compartir el juego</p>

        {loading && <p className="text-bfa-cream/70 text-sm">Buscando la dirección…</p>}

        {!loading && !url && (
          <p className="text-bfa-cream/70 text-sm">
            {network
              ? 'Esta computadora no está conectada a una red, así que nadie más puede entrar todavía.'
              : 'Abriste el juego como «localhost», que solo sirve en esta computadora. Para compartirlo, abrilo con la dirección de red de esta computadora.'}
          </p>
        )}

        {url && (
          <>
            <p className="text-bfa-cream/70 text-sm">Pasá esta dirección a quien quiera jugar:</p>
            {/* Se muestra entera (hay quien la copia a mano desde un proyector); un toque la selecciona */}
            <p
              data-testid="share-url"
              className="select-all [overflow-wrap:anywhere] rounded-xl bg-black/40 border border-bfa-green-500/40 px-3 py-2 font-mono text-sm text-bfa-cream"
            >
              {url.slice(0, url.indexOf('//') + 2)}<wbr />{url.slice(url.indexOf('//') + 2)}
            </p>

            <button type="button" autoFocus onClick={() => { void copyText(url).then(setCopied) }} className="btn-gold w-full">
              🔗 Copiar enlace
            </button>
            {copied !== null && (
              <p role="status" className="text-bfa-green-300 text-xs">
                {copied ? '✅ Enlace copiado' : 'No se pudo copiar: seleccioná la dirección y copiala a mano.'}
              </p>
            )}

            {typeof navigator.share === 'function' && (
              <button
                type="button" className="btn-secondary w-full"
                // Cerrar el menú de compartir sin elegir nada no es un error
                onClick={() => { navigator.share({ title: 'AGROPOLY BFA', text: SHARE_TEXT, url }).catch(() => {}) }}
              >
                📤 Compartir…
              </button>
            )}

            {inside ? (
              <p className="text-bfa-cream/50 text-xs">Abre solo para quienes estén en la misma red que esta computadora.</p>
            ) : (
              <a href={whatsappUrl(url)} target="_blank" rel="noopener noreferrer" className="btn-secondary w-full block">
                💬 WhatsApp
              </a>
            )}

            {urls.length > 1 && (
              <div className="flex flex-col gap-1">
                <p className="text-bfa-cream/50 text-xs">¿No abre? Probá con otra dirección:</p>
                {urls.map((other, i) => other !== url && (
                  <button
                    key={other} type="button" onClick={() => { setChoice(i); setCopied(null) }}
                    className="font-mono text-xs text-bfa-green-300 underline break-all"
                  >
                    {other}
                  </button>
                ))}
              </div>
            )}
          </>
        )}

        <button type="button" onClick={onClose} className="btn-secondary w-full">Cerrar</button>
      </div>
    </div>,
    document.body,
  )
}
