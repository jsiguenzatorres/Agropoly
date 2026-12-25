// Medidor del clima: qué tiempo hace, cuánto paga la cosecha y qué tan cerca está de cambiar.

import { CLIMATE_INFO, changeChance, type ClimateFace } from '@agropoly/game-engine'

export function WeatherMeter({ face, age }: { face: ClimateFace; age: number }) {
  const info = CLIMATE_INFO[face]
  const chance = changeChance(face, age)
  const status = chance === 0 ? 'Estable' : chance < 0.35 ? 'Puede cambiar' : 'Cambio cercano'
  const color = chance === 0 ? '#4CAF70' : chance < 0.35 ? '#F5C518' : '#E67E22'
  const fill = Math.max(8, Math.min(100, Math.round((chance / 0.6) * 100)))

  return (
    <div
      className="glass-card px-2.5 py-1.5 sm:px-3 sm:py-2 w-28 sm:w-40"
      role="status"
      data-testid="weather-meter"
      aria-label={`Clima: ${info.label}. Las cosechas pagan por ${info.multiplier}. ${status}.`}
    >
      <div className="flex items-center gap-1.5">
        <span className="text-xl sm:text-2xl leading-none">{info.emoji}</span>
        <div className="leading-tight">
          <p className="text-bfa-gold-500 font-bold text-[11px] sm:text-xs">{info.label}</p>
          <p className="text-bfa-cream/70 text-[9px] sm:text-[10px] font-mono">cosecha ×{info.multiplier}</p>
        </div>
      </div>
      <div className="mt-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${fill}%`, background: color }} />
      </div>
      <p className="mt-0.5 text-[9px] font-mono" style={{ color }}>{status}</p>
    </div>
  )
}
