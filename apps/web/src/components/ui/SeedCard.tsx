// Al empezar una partida, quien no ganó la anterior encuentra brotada su semilla con la idea que quedó pendiente.
import { useEffect, useRef, useState } from 'react'
import { HABITS } from '../../lib/habits'
import { clearSeed, readSeed } from '../../lib/seed'
import { prefersReducedMotion } from '../../lib/device-tier'
import { sfx } from '../../lib/sfx'
import { usePresentationStore } from '../../store/presentationStore'

const SHOWN_MS = 9000
const W = 220, H = 170

/** El brote con hojas del BFA. Si no carga, queda el emoji y la tarjeta dice lo mismo. */
function Sprout() {
  const ref = useRef<HTMLCanvasElement>(null)
  const [drawn, setDrawn] = useState(false)
  useEffect(() => {
    let alive = true, frame = 0
    void Promise.all([import('../../scenes/props'), import('../../scenes/moves'), import('../../intro/pen')]).then(([{ plant, spark }, { pop }, { setBrush }]) => {
      const ctx = ref.current?.getContext('2d')
      if (!alive || !ctx) return
      setDrawn(true)
      const still = prefersReducedMotion(), start = performance.now()
      const paint = (now: number) => {
        const t = still ? 9 : (now - start) / 1000, up = Math.max(.01, pop(t, .15, 1.9, .38))
        ctx.setTransform(2, 0, 0, 2, 0, 0); ctx.clearRect(0, 0, W, H); setBrush(ctx); ctx.save(); ctx.translate(W / 2, H - 14)
        ctx.fillStyle = '#5C3A20'; ctx.beginPath(); ctx.ellipse(0, 2, 62, 11, 0, 0, 7); ctx.fill()
        plant(104 * up, { leaves: 2, size: .7 * Math.min(1.2, up), bow: still ? 0 : 6 * Math.sin(t * 2.4) })
        for (let i = 0; i < 8; i++) { const v = (t - .25 - i * .04) / .8; if (v > 0 && v < 1) spark(Math.cos(i * .8) * 95 * v, -60 - 70 * v * Math.abs(Math.sin(i * 1.7)), 13 * Math.sin(Math.PI * v), '#FFF3B8') }
        ctx.restore()
        if (alive && !still) frame = requestAnimationFrame(paint)
      }
      frame = requestAnimationFrame(paint)
    }).catch(() => { /* queda el emoji */ })
    return () => { alive = false; cancelAnimationFrame(frame) }
  }, [])
  return (
    <div className="relative mx-auto h-[170px] w-[220px]" aria-hidden="true">
      {!drawn && <span className="absolute inset-0 flex items-end justify-center pb-3 text-8xl">🌱</span>}
      <canvas ref={ref} width={W * 2} height={H * 2} className="h-full w-full" />
    </div>
  )
}

export function SeedCard({ onClose }: { onClose: () => void }) {
  const [habit] = useState(() => readSeed())
  const setBusy = usePresentationStore(s => s.setBusy)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    if (!habit) { close.current(); return }
    setBusy('seed', true, SHOWN_MS + 1000)
    try { sfx.achievement() } catch { /* audio opcional */ }
    const t = window.setTimeout(() => { clearSeed(); close.current() }, SHOWN_MS)
    return () => { window.clearTimeout(t); setBusy('seed', false) }
  }, [habit, setBusy])
  if (!habit) return null
  const done = () => { clearSeed(); onClose() }
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/65 p-6" role="dialog" aria-modal="true" aria-labelledby="seed-title" data-testid="seed-card">
      <div className="glass-card w-full max-w-sm p-5 text-center">
        <Sprout />
        <h2 id="seed-title" className="mt-2 font-display text-2xl font-black text-bfa-gold-500">¡Tu semilla brotó!</h2>
        <p className="mt-2 text-sm text-bfa-cream/80">De la partida anterior quedó sembrada esta idea:</p>
        <p className="mt-1 text-lg font-bold text-[#CFEFA0]">«{HABITS[habit].rule}»</p>
        <button type="button" autoFocus onClick={done} className="btn-gold mt-4 w-full">🌽 A sembrar otra vez</button>
      </div>
    </div>
  )
}
