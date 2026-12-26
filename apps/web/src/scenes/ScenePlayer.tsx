import { useEffect, useMemo, useRef, useState } from 'react'
import { TokenIcon, type Mood } from '../components/ui/TokenIcon'
import { FLAT, LEAF, LEAF_OUTLINE } from '../intro/leaf'
import { clamp, smooth } from '../intro/motion'
import { setBrush } from '../intro/pen'
import { sfx } from '../lib/sfx'
import { createScene } from './index'
import { createStage, type FigurePlace, type Stage } from './stage'
import type { SceneArt, SceneData, SceneId } from './types'

interface Props {
  id: SceneId
  data: SceneData
  /** Ya la vio en esta partida: solo el remate. */
  brief?: boolean
  onEnd: () => void
  /** Hora fija en segundos, para revisar o grabar la escena cuadro por cuadro. */
  clock?: () => number
}

const MAX_PIXELS = 2_300_000
const APPEAR = .26, OPENING = .46, CLOSING = .34   // la hoja aparece, se abre en la escena y al final se cierra
const FIGURE = 200
const isMascot = (token: string) => token === 'ternero' || token === 'ternera'
/** A qué altura de su cuadro termina cada ficha, para que ninguna flote. */
const FEET: Partial<Record<string, number>> = { ternero: 1.02, ternera: 1.02, pez: .85, tractor: .84 }
const feet = (token: string) => FEET[token] ?? .95

/** La hoja del BFA es la ventana: tamaño en píxeles, giro y cuánto se ve su color encima. */
function iris(t: number, left: number, whole: number) {
  const small = whole * .24, full = whole * 1.5
  if (left < CLOSING) { const u = 1 - left / CLOSING; return { size: full * (1 - u) ** 2.2 + small * .3 * (1 - u), turn: .5 * u * u, paint: smooth(u * 1.7) } }
  if (t < APPEAR) { const u = t / APPEAR, b = 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2; return { size: small * Math.max(0, b), turn: -1.1 * (1 - u) ** 2, paint: 1 } }
  const u = clamp((t - APPEAR) / OPENING)
  return u >= 1 ? null : { size: small + (full - small) * u ** 2.6, turn: 0, paint: 1 - smooth(u * 1.35) }
}

/** Escena corta a pantalla completa: se dibuja en vivo, no usa Internet y se salta con un toque. */
export function ScenePlayer({ id, data, brief, onEnd, clock }: Props) {
  const rootRef = useRef<HTMLDivElement>(null), windowRef = useRef<HTMLDivElement>(null), canvasRef = useRef<HTMLCanvasElement>(null), leafRef = useRef<SVGSVGElement>(null)
  const figureRefs = useRef(new Map<string, HTMLDivElement>())
  const [art] = useState<SceneArt>(() => ({ logo: null }))
  const scene = useMemo(() => createScene(id, data, art), [id, data, art])
  const start = brief ? scene.brief ?? 0 : 0
  const [now, setNow] = useState(() => ({ caption: -1, moods: scene.figures.map(f => f.mood(start)) }))
  const caption = scene.captions[now.caption]

  useEffect(() => {
    if (id !== 'gana') return
    const im = new Image(); im.onload = () => { art.logo = im }; im.src = '/logo-bfa.png'
  }, [id, art])

  useEffect(() => {
    const canvas = canvasRef.current, ctx = canvas?.getContext('2d'), hole = windowRef.current, mark = leafRef.current
    if (!canvas || !ctx || !hole || !mark) { onEnd(); return }
    let frame = 0, stopped = false, spent = 0, before = 0, detail = 1, rich = 1, plain = false, slow = 0, vw = 0, vh = 0, shown = '', cue = start
    let stage: Stage | undefined
    const total = scene.length - start + APPEAR

    const fit = () => {
      const best = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / (vw * vh))), ratio = Math.min(best, Math.max(best * detail, vw < 700 ? 1 : .65))
      canvas.width = Math.round(vw * ratio); canvas.height = Math.round(vh * ratio); ctx.setTransform(canvas.width / vw, 0, 0, canvas.height / vh, 0, 0)
    }
    const resize = () => {
      if (window.innerWidth === vw && window.innerHeight === vh) return
      vw = window.innerWidth; vh = window.innerHeight; fit(); stage = createStage(vw, vh)
    }
    const place = (el: HTMLDivElement, p: FigurePlace | undefined, mascot: boolean) => {
      el.style.visibility = p && p.alpha > 0 ? 'visible' : 'hidden'
      if (!p) return
      const k = p.size * (mascot ? .7 : 1.22) / FIGURE
      el.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) rotate(${p.rot.toFixed(3)}rad) scale(${(k * p.sx).toFixed(4)},${(k * p.sy).toFixed(4)})`
      el.style.opacity = String(p.alpha); el.style.zIndex = String(Math.round(900 - p.depth * 10))
    }
    const draw = () => {
      if (!stage) return
      const t = Math.min(scene.length - .001, start + Math.max(0, spent - APPEAR))
      ctx.save(); setBrush(ctx); scene.paint(stage, t, rich); ctx.restore()
      for (const f of scene.figures) { const el = figureRefs.current.get(f.name); if (el) place(el, stage.figures.get(f.name), isMascot(f.token)) }

      const w = iris(spent, total - spent, Math.hypot(vw, vh))
      if (w) {
        const c = Math.cos(w.turn) * w.size, s = Math.sin(w.turn) * w.size
        hole.style.clipPath = spent < APPEAR ? 'polygon(0 0,0 0,0 0)' : `polygon(${LEAF_OUTLINE.map(([x, y]) => `${(vw / 2 + x * c - y * s).toFixed(1)}px ${(vh / 2 + x * s + y * c).toFixed(1)}px`).join(',')})`
        mark.style.opacity = String(w.paint); mark.style.transform = `translate(-50%,-50%) rotate(${w.turn}rad) scale(${w.size / 400})`
      } else if (hole.style.clipPath !== 'none') { hole.style.clipPath = 'none'; mark.style.opacity = '0' }

      let caption = -1
      scene.captions.forEach((c, i) => { if (t >= c.from) caption = i })
      const moods = scene.figures.map(f => f.mood(t)), key = caption + moods.join()
      if (key !== shown) { shown = key; setNow({ caption, moods }) }
      if (!clock) for (const c of scene.cues) if (c.at >= cue && c.at < t) { try { sfx[c.sound]() } catch { /* audio opcional */ } }
      cue = t
    }
    const tick = (at: number) => {
      if (stopped) return
      const passed = before ? at - before : 16
      before = at
      if (clock) spent = clock()
      else {
        spent += Math.min(passed, 120) / 1000   // con la pestaña escondida, la escena espera
        slow = spent > .8 && passed > (plain ? 38 : 26) && passed < 400 ? slow + 1 : Math.max(0, slow - .5)
        if (slow > 7) { slow = 0; if (plain) { if (detail > .4) { detail *= .75; fit() } } else plain = true }
        if (plain) rich = Math.max(0, rich - passed / 500)
        if (spent >= total) { stopped = true; onEnd(); return }
      }
      draw(); frame = requestAnimationFrame(tick)
    }
    resize(); draw(); frame = requestAnimationFrame(tick)
    window.addEventListener('resize', resize)
    rootRef.current?.focus({ preventScroll: true })
    return () => { stopped = true; cancelAnimationFrame(frame); window.removeEventListener('resize', resize) }
  }, [scene, start, onEnd, clock])

  const moods = now.moods.length === scene.figures.length ? now.moods : scene.figures.map((): Mood => 'wait')
  return (
    <div
      ref={rootRef} data-testid="scene" data-scene={id} role="button" tabIndex={0} aria-label="Escena de la partida. Tocá para saltarla"
      onClick={e => { e.stopPropagation(); onEnd() }}
      onKeyDown={e => { if (['Enter', ' ', 'Escape'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); onEnd() } }}
      className="fixed inset-0 z-[120] cursor-pointer touch-none select-none overflow-hidden outline-none"
    >
      <div ref={windowRef} className="absolute inset-0 overflow-hidden" style={{ clipPath: 'polygon(0 0,0 0,0 0)' }}>
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
        {scene.figures.map((f, i) => (
          <div
            key={f.name} ref={el => { if (el) figureRefs.current.set(f.name, el); else figureRefs.current.delete(f.name) }} aria-hidden="true"
            className="absolute" style={{ left: -FIGURE / 2, top: -FIGURE * feet(f.token), transformOrigin: `50% ${feet(f.token) * 100}%`, visibility: 'hidden' }}
          >
            <TokenIcon id={f.token} size={FIGURE} mood={moods[i]} />
          </div>
        ))}
        {caption?.title && (
          <div key={caption.title} className="scene-sign absolute inset-x-0 top-0 z-[950] flex justify-center px-3">
            <p className="relative mt-[max(1.25rem,5vh)] max-w-full rounded-2xl border-4 border-[#0F5A2A] bg-gradient-to-b from-[#2C9A46] to-[#137234] px-6 py-2 text-center font-display text-[clamp(1.5rem,6vmin,3.25rem)] font-black leading-tight text-white shadow-2xl sm:px-10">
              {caption.title}
            </p>
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 z-[950] bg-gradient-to-t from-[#04150A]/95 via-[#04150A]/60 to-transparent px-5 pb-[max(1.5rem,5vh)] pt-14 text-center [text-shadow:0_2px_6px_rgba(4,21,10,.9)]" aria-live="polite">
          {caption && (
            <div key={now.caption} className="scene-caption mx-auto max-w-3xl">
              <p className={`font-bold text-white ${caption.rule ? 'text-[clamp(1rem,3vmin,1.4rem)]' : 'text-[clamp(1.2rem,4vmin,2rem)] leading-snug'}`}>{caption.line}</p>
              {caption.rule && <p className="mt-1 text-[clamp(1.35rem,4.8vmin,2.4rem)] font-extrabold leading-tight text-[#FFD04A]">{caption.rule}</p>}
            </div>
          )}
        </div>
        <span className="absolute right-3 top-3 z-[960] rounded-full bg-black/35 px-3 py-1 font-mono text-[11px] text-white/80">Saltar ⏭</span>
      </div>
      <svg ref={leafRef} viewBox={`0 0 ${LEAF} ${LEAF}`} width="400" height="400" aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2" style={{ opacity: 0 }}>
        <defs>
          <linearGradient id="scene-leaf-a" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={LEAF}><stop offset="0" stopColor="#EA8130" /><stop offset=".72" stopColor="#FBCA05" /></linearGradient>
          <linearGradient id="scene-leaf-b" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={LEAF}><stop offset="0" stopColor="#4FA52B" /><stop offset=".72" stopColor="#AAC400" /></linearGradient>
        </defs>
        <path d={FLAT.lower} fill="url(#scene-leaf-b)" /><path d={FLAT.upper} fill="url(#scene-leaf-a)" /><path d={FLAT.shade} fill="#1D6B2B" opacity=".55" /><path d={FLAT.arrow} fill="#fff" />
      </svg>
      <style>{`
        @keyframes scene-caption{0%{opacity:0;transform:translateY(16px) scale(.96)}100%{opacity:1;transform:none}}
        @keyframes scene-sign{0%{transform:translateY(-130%) rotate(-5deg)}55%{transform:translateY(5%) rotate(2deg)}78%{transform:translateY(-2%) rotate(-1deg)}100%{transform:none}}
        .scene-caption{animation:scene-caption .3s cubic-bezier(.2,1.3,.4,1) both}.scene-sign{animation:scene-sign .8s cubic-bezier(.3,.8,.4,1) both}`}</style>
    </div>
  )
}
