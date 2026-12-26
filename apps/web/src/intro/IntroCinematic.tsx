import { useEffect, useRef, useState, type RefObject } from 'react'
import { createScene, DIVE, FINISH, OPEN, REVEAL, type Rect } from './scene'

interface Props {
  /** El logo del menú: ahí termina la introducción. */
  logoRef: RefObject<HTMLImageElement>
  /** La portada ya llegó a su lugar: el menú puede aparecer. */
  onLand: () => void
  /** Terminó, se saltó o no se pudo mostrar. */
  onEnd: () => void
}

const LOAD_LIMIT = 6000        // si las imágenes no llegan, se pasa al menú
const MAX_PIXELS = 2_600_000

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const im = new Image()
    im.onload = () => { im.decode().catch(() => undefined).then(() => resolve(im)) }
    im.onerror = () => reject(new Error(src))
    im.src = src
  })
}

/** Introducción animada a pantalla completa. Se dibuja en vivo: llena cualquier pantalla y no usa Internet. */
export function IntroCinematic({ logoRef, onLand, onEnd }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const overlayRef = useRef<HTMLDivElement>(null)
  const [passing, setPassing] = useState(false)   // el menú ya está: las hojas caen encima sin estorbar los toques

  useEffect(() => {
    const canvas = canvasRef.current, ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) { onEnd(); return }

    let frame = 0, stopped = false, landed = false, ready = false
    let t = OPEN, before = 0, detail = 1, rich = 1, plain = false, slow = 0, vw = 0, vh = 0
    const art = { layers: new Image() as CanvasImageSource, bank: new Image() as CanvasImageSource, cover: new Image() as CanvasImageSource }
    let scene: ReturnType<typeof createScene> | undefined

    const stop = () => { stopped = true; cancelAnimationFrame(frame); clearTimeout(limit) }
    const end = () => { if (!stopped) { stop(); onEnd() } }
    const limit = setTimeout(() => { if (!ready) end() }, LOAD_LIMIT)

    const logoRect = (): Rect => {
      const r = logoRef.current?.getBoundingClientRect()
      return r && r.width > 0 ? { x: r.left, y: r.top, w: r.width, h: r.height } : { x: vw / 2 - 150, y: 60, w: 300, h: 127 }
    }
    const fit = () => {
      const best = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / (vw * vh)))
      const ratio = Math.min(best, Math.max(best * detail, vw < 700 ? 1 : .65))   // con ese mínimo no se ve pixelado
      canvas.width = Math.round(vw * ratio); canvas.height = Math.round(vh * ratio)
      ctx.setTransform(canvas.width / vw, 0, 0, canvas.height / vh, 0, 0)
    }
    const resize = () => {
      if (window.innerWidth === vw && window.innerHeight === vh) return
      vw = window.innerWidth; vh = window.innerHeight
      fit(); scene = createScene(vw, vh, logoRect(), art)
    }

    const tick = (now: number) => {
      if (stopped || !scene) return
      const passed = before ? now - before : 16
      before = now
      // Con la pestaña escondida el reloj se detiene. En equipos lentos la historia sigue a su ritmo:
      // primero se apagan de a poco las luces costosas y después se baja la nitidez
      t += Math.min(passed, 120) / 1000
      if (!ready) t = Math.min(t, DIVE - .3)
      slow = t > OPEN + .7 && passed > 26 && passed < 400 ? slow + 1 : Math.max(0, slow - .5)
      if (slow > 9) { slow = 0; if (plain) { if (detail > .4) { detail *= .75; fit() } } else plain = true }
      if (plain) rich = Math.max(0, rich - passed / 600)
      if (t >= FINISH) { end(); return }
      scene.render(ctx, t, logoRect(), rich)
      if (!landed && t >= REVEAL) { landed = true; setPassing(true); onLand() }
      frame = requestAnimationFrame(tick)
    }

    Promise.all(['/bfa/capas-intro.webp', '/logo-bfa.png', '/bfa/logo-agropoly.webp'].map(loadImage))
      .then(([layers, bank, cover]) => { Object.assign(art, { layers, bank, cover }); ready = true })
      .catch(end)
    resize()
    frame = requestAnimationFrame(tick)
    window.addEventListener('resize', resize)
    overlayRef.current?.focus({ preventScroll: true })
    return () => { stop(); window.removeEventListener('resize', resize) }
  }, [logoRef, onLand, onEnd])

  return (
    <div
      ref={overlayRef}
      data-testid="intro"
      role="button"
      tabIndex={0}
      aria-label="Introducción de AGROPOLY. Tocá para saltarla"
      onClick={e => { e.stopPropagation(); onEnd() }}
      onKeyDown={e => { if (['Enter', ' ', 'Escape'].includes(e.key)) { e.preventDefault(); onEnd() } }}
      aria-hidden={passing}
      className={`fixed inset-0 z-40 touch-none outline-none ${passing ? 'pointer-events-none' : 'cursor-pointer'}`}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
      {!passing && (
        <p className="absolute bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/25 px-3 py-1 font-mono text-xs tracking-widest text-bfa-cream/70">
          click para saltar
        </p>
      )}
    </div>
  )
}
