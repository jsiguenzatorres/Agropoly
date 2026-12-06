// Aplica la sacudida de pantalla al contenedor del tablero (no a la interfaz, que se
// mantiene legible). Usa la API de animaciones del navegador: no toca el motor 3D ni
// los controles de cámara.

import { useEffect, type RefObject } from 'react'
import { useShakeStore } from '../../store/shakeStore'
import { currentFx } from '../../lib/fx-settings'
import { shakeDuration, shakeKeyframes } from '../../lib/fx-math'

export function useScreenShake(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    return useShakeStore.subscribe((s, prev) => {
      if (s.seq === prev.seq) return
      const el = ref.current
      if (!el || typeof el.animate !== 'function') return
      if (!currentFx().shake) return
      el.animate(shakeKeyframes(s.intensity), { duration: shakeDuration(s.intensity), easing: 'linear' })
    })
  }, [ref])
}
