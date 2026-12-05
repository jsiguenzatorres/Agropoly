// Ajustes de efectos — botón compacto del HUD con un panel desplegable.
// Hoy: vibración y calidad. Cada bloque de la Fase 5 agrega su fila aquí
// (sacudida, partículas, ambiente) cuando el efecto existe.

import { useEffect, useState } from 'react'
import { useFxSettings, resolveFx, type FxQuality } from '../../lib/fx-settings'
import { detectTier, prefersReducedMotion } from '../../lib/device-tier'
import { isHapticsSupported, playHaptic } from '../../lib/haptics'
import { track } from '../../lib/analytics'

const TIER_LABEL = { low: 'básica', medium: 'media', high: 'alta' } as const
const QUALITY_OPTIONS: { value: FxQuality; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'alta', label: 'Alta' },
  { value: 'baja', label: 'Baja' },
]

export function FxSettingsButton() {
  const [open, setOpen] = useState(false)
  const haptics = useFxSettings(s => s.haptics)
  const shake = useFxSettings(s => s.shake)
  const particles = useFxSettings(s => s.particles)
  const ambience = useFxSettings(s => s.ambience)
  const quality = useFxSettings(s => s.quality)
  const set = useFxSettings(s => s.set)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const tier = detectTier()
  const resolved = resolveFx({ haptics, shake, particles, ambience, quality }, tier, prefersReducedMotion())
  const hapticsSupported = isHapticsSupported()

  function toggleHaptics() {
    const next = !haptics
    set({ haptics: next })
    track('fx_settings_changed', { key: 'haptics', value: next })
    if (next) playHaptic('toggle', { enabled: () => true, vibrate: hapticsSupported ? p => navigator.vibrate(p) : null })
  }

  function changeQuality(value: FxQuality) {
    set({ quality: value })
    track('fx_settings_changed', { key: 'quality', value })
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        className={`relative z-50 glass-card px-2 py-1 text-[10px] sm:text-xs font-mono transition-all ${
          open ? 'border-bfa-gold-500/60 text-bfa-gold-500 bg-bfa-gold-500/10' : 'text-bfa-cream/70'
        }`}
        title="Ajustes de efectos"
        aria-label="Ajustes de efectos"
        aria-expanded={open}
      >
        ✨
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} aria-hidden="true" />
          <div
            role="dialog"
            aria-label="Ajustes de efectos"
            className="absolute right-0 sm:right-auto sm:left-0 top-full mt-2 z-50 glass-card !bg-black/90 p-3 w-60 text-xs text-bfa-cream space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-semibold">Vibración</p>
                <p className="text-[10px] text-bfa-cream/60">
                  {hapticsSupported ? 'En compras, rentas y eventos' : 'No disponible en este dispositivo'}
                </p>
              </div>
              <button
                onClick={toggleHaptics}
                disabled={!hapticsSupported}
                aria-pressed={haptics && hapticsSupported}
                className={`px-2 py-1 rounded font-mono text-[11px] border transition-colors disabled:opacity-40 ${
                  haptics && hapticsSupported
                    ? 'border-bfa-gold-500/60 text-bfa-gold-500 bg-bfa-gold-500/10'
                    : 'border-white/20 text-bfa-cream/60'
                }`}
              >
                {haptics && hapticsSupported ? 'ON' : 'off'}
              </button>
            </div>

            <div>
              <p className="font-semibold">Calidad de efectos</p>
              <div className="mt-1 flex gap-1" role="group" aria-label="Calidad de efectos">
                {QUALITY_OPTIONS.map(o => (
                  <button
                    key={o.value}
                    onClick={() => changeQuality(o.value)}
                    aria-pressed={quality === o.value}
                    className={`flex-1 px-2 py-1 rounded font-mono text-[11px] border transition-colors ${
                      quality === o.value
                        ? 'border-bfa-gold-500/60 text-bfa-gold-500 bg-bfa-gold-500/10'
                        : 'border-white/20 text-bfa-cream/60'
                    }`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
              <p className="mt-1 text-[10px] text-bfa-cream/60">
                Tu dispositivo: gama {TIER_LABEL[tier]} · calidad aplicada: {resolved.quality}
                {prefersReducedMotion() && ' · movimiento reducido por el sistema'}
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
