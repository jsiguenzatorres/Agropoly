// Número que "cuenta" desde el valor anterior hasta el nuevo (saldos en fomentos).
// Con "reducir movimiento" cambia al instante. El valor final siempre es el real.

import { useEffect, useRef, useState } from 'react'
import { tweenValue } from '../../lib/fx-math'
import { prefersReducedMotion } from '../../lib/device-tier'

export function AnimatedFomentos({ value, duration = 700 }: { value: number; duration?: number }) {
  const [shown, setShown] = useState(value)
  const current = useRef(value)

  useEffect(() => {
    if (current.current === value) return
    if (prefersReducedMotion()) {
      current.current = value
      setShown(value)
      return
    }
    const from = current.current
    const start = performance.now()
    let raf = 0
    const tick = (now: number) => {
      const t = (now - start) / duration
      const v = tweenValue(from, value, t)
      current.current = v
      setShown(v)
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, duration])

  return <>{shown}</>
}
