// Ajustes de efectos — botón compacto del HUD con un panel desplegable.
// Cada bloque de la Fase 5 agrega su fila aquí cuando el efecto existe
// (hoy: vibración, sacudida, partículas y calidad; después: ambiente).

import { useEffect, useState } from 'react'
import { useFxSettings, resolveFx, type FxQuality, type FxSettings } from '../../lib/fx-settings'
import { detectTier, prefersReducedMotion } from '../../lib/device-tier'
import { isHapticsSupported, playHaptic } from '../../lib/haptics'
import { track } from '../../lib/analytics'

const TIER_LABEL = { low: 'básica', medium: 'media', high: 'alta' } as const
const QUALITY_OPTIONS: { value: FxQuality; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'alta', label: 'Alta' },
  { value: 'baja', label: 'Baja' },
]

const ON_CLASS = 'border-bfa-gold-500/60 text-bfa-gold-500 bg-bfa-gold-500/10'
const OFF_CLASS = 'border-white/20 text-bfa-cream/60'

function ToggleRow({ title, hint, on, disabled, onToggle }: {
  title: string; hint: string; on: boolean; disabled?: boolean; onToggle: () => void
}) {
  const active = on && !disabled
  return (
    <div className="flex items-center justify-between gap-2">
      <div>
        <p className="font-semibold">{title}</p>
        <p className="text-[10px] text-bfa-cream/60">{hint}</p>
      </div>
      <button
        onClick={onToggle}
        disabled={disabled}
        aria-pressed={active}
        aria-label={title}
        className={`px-2 py-1 rounded font-mono text-[11px] border transition-colors disabled:opacity-40 ${active ? ON_CLASS : OFF_CLASS}`}
      >
        {active ? 'ON' : 'off'}
      </button>
    </div>
  )
}

function VolumeRow({ title, value, disabled, onChange }: {
  title: string; value: number; disabled?: boolean; onChange: (v: number) => void
}) {
  return (
    <label className={`block ${disabled ? 'opacity-40' : ''}`}>
      <span className="flex justify-between font-semibold">
        <span>{title}</span>
        <span className="font-mono text-[11px] text-bfa-cream/70">{Math.round(value * 100)}%</span>
      </span>
      <input
        type="range" min={0} max={100} step={5}
        value={Math.round(value * 100)}
        disabled={disabled}
        aria-label={title}
        onChange={e => onChange(Number(e.target.value) / 100)}
        className="mt-1 w-full accent-[#F5C518]"
      />
    </label>
  )
}

export function FxSettingsButton() {
  const [open, setOpen] = useState(false)
  const haptics = useFxSettings(s => s.haptics)
  const shake = useFxSettings(s => s.shake)
  const particles = useFxSettings(s => s.particles)
  const ambience = useFxSettings(s => s.ambience)
  const scenery = useFxSettings(s => s.scenery)
  const cinematic = useFxSettings(s => s.cinematic)
  const quality = useFxSettings(s => s.quality)
  const volMaster = useFxSettings(s => s.volMaster)
  const volMusic = useFxSettings(s => s.volMusic)
  const volAmbience = useFxSettings(s => s.volAmbience)
  const set = useFxSettings(s => s.set)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const tier = detectTier()
  const reduced = prefersReducedMotion()
  const resolved = resolveFx({ haptics, shake, particles, ambience, scenery, cinematic, quality }, tier, reduced)
  const hapticsSupported = isHapticsSupported()

  function change<K extends keyof FxSettings>(key: K, value: FxSettings[K]) {
    set({ [key]: value } as Partial<FxSettings>)
    track('fx_settings_changed', { key, value })
  }

  function toggleHaptics() {
    const next = !haptics
    change('haptics', next)
    if (next) playHaptic('toggle', { enabled: () => true, vibrate: hapticsSupported ? p => navigator.vibrate(p) : null })
  }

  const motionHint = (on: string) => reduced ? 'Desactivado por "reducir movimiento" del sistema' : on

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
            className="absolute right-0 sm:right-auto sm:left-0 top-full mt-2 z-50 glass-card !bg-black/90 p-3 w-64 max-h-[75vh] overflow-y-auto text-xs text-bfa-cream space-y-3"
          >
            <ToggleRow
              title="Vibración"
              hint={hapticsSupported ? 'En compras, rentas y eventos' : 'No disponible en este dispositivo'}
              on={haptics}
              disabled={!hapticsSupported}
              onToggle={toggleHaptics}
            />
            <ToggleRow
              title="Sacudida"
              hint={motionHint(resolved.quality === 'baja' ? 'No se aplica en calidad baja' : 'Al perder mucho dinero o ir a Emergencia')}
              on={shake}
              disabled={reduced}
              onToggle={() => change('shake', !shake)}
            />
            <ToggleRow
              title="Partículas"
              hint={motionHint('Hojas, chispas y confeti')}
              on={particles}
              disabled={reduced}
              onToggle={() => change('particles', !particles)}
            />
            <ToggleRow
              title="Escenario vivo"
              hint={motionHint(resolved.quality === 'baja' ? 'No se aplica en calidad baja' : 'Luz que cambia, nubes, neblina y fichas animadas')}
              on={scenery}
              disabled={reduced}
              onToggle={() => change('scenery', !scenery)}
            />
            <ToggleRow
              title="Cámara cinematográfica"
              hint={motionHint(resolved.quality === 'baja' ? 'No se aplica en calidad baja' : 'Acerca la vista al comprar o caer en Riesgo; toca para omitir')}
              on={cinematic}
              disabled={reduced}
              onToggle={() => change('cinematic', !cinematic)}
            />

            <div className="space-y-2 border-t border-white/10 pt-3">
              <VolumeRow title="Volumen general" value={volMaster} onChange={v => set({ volMaster: v })} />
              <VolumeRow title="Música" value={volMusic} onChange={v => set({ volMusic: v })} />
              <ToggleRow
                title="Ambiente por región"
                hint="Viento, grillos, pájaros u oleaje según dónde esté la ficha"
                on={ambience}
                onToggle={() => change('ambience', !ambience)}
              />
              <VolumeRow title="Volumen del ambiente" value={volAmbience} disabled={!ambience} onChange={v => set({ volAmbience: v })} />
              <p className="text-[10px] text-bfa-cream/60">La música y el ambiente suenan con el botón 🎵 del juego.</p>
            </div>

            <div>
              <p className="font-semibold">Calidad de efectos</p>
              <div className="mt-1 flex gap-1" role="group" aria-label="Calidad de efectos">
                {QUALITY_OPTIONS.map(o => (
                  <button
                    key={o.value}
                    onClick={() => change('quality', o.value)}
                    aria-pressed={quality === o.value}
                    className={`flex-1 px-2 py-1 rounded font-mono text-[11px] border transition-colors ${quality === o.value ? ON_CLASS : OFF_CLASS}`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
              <p className="mt-1 text-[10px] text-bfa-cream/60">
                Tu dispositivo: gama {TIER_LABEL[tier]} · calidad aplicada: {resolved.quality}
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
