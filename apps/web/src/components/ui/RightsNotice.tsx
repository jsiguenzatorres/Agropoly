import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { RIGHTS_LINE, RIGHTS_TEXT } from '../../lib/rights'

// Aviso completo de derechos y marcas del BFA.

export function RightsNotice({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-6 bg-black/70 overflow-y-auto"
      role="dialog" aria-modal="true" aria-labelledby="rights-title" onClick={onClose}
    >
      <div className="w-full max-w-md my-auto p-5 flex flex-col gap-3 rounded-2xl border border-white/10 bg-bfa-dark shadow-2xl" onClick={e => e.stopPropagation()}>
        <img src="/logo-bfa.png" alt="Banco de Fomento Agropecuario" className="mx-auto h-12 w-auto" />
        <p id="rights-title" className="text-center font-display text-bfa-gold-500 text-lg">Derechos y marcas</p>
        <p className="text-center text-bfa-cream text-sm font-bold leading-snug">{RIGHTS_LINE}</p>
        {RIGHTS_TEXT.map(t => <p key={t} className="text-bfa-cream/80 text-sm leading-snug">{t}</p>)}
        <button type="button" autoFocus onClick={onClose} className="btn-secondary w-full mt-1">Cerrar</button>
      </div>
    </div>,
    document.body,
  )
}
