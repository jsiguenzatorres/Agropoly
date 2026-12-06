// Efectos efectivos como hook reactivo: cambia si el jugador toca un ajuste
// o si la medición de FPS baja la gama a mitad de partida.

import { useEffect, useMemo, useState } from 'react'
import { currentFx, useFxSettings, type ResolvedFx } from './fx-settings'
import { onTierChange } from './device-tier'

export function useResolvedFx(): ResolvedFx {
  const haptics = useFxSettings(s => s.haptics)
  const shake = useFxSettings(s => s.shake)
  const particles = useFxSettings(s => s.particles)
  const ambience = useFxSettings(s => s.ambience)
  const scenery = useFxSettings(s => s.scenery)
  const cinematic = useFxSettings(s => s.cinematic)
  const quality = useFxSettings(s => s.quality)
  const [tick, setTick] = useState(0)
  useEffect(() => onTierChange(() => setTick(t => t + 1)), [])
  // currentFx() lee el store y el dispositivo; las dependencias solo avisan cuándo recalcular.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => currentFx(), [haptics, shake, particles, ambience, scenery, cinematic, quality, tick])
}
