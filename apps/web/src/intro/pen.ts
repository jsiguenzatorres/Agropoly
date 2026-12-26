// Pincel compartido por toda la introducción: el lienzo activo y las figuras básicas.

export let g: CanvasRenderingContext2D
export function setBrush(ctx: CanvasRenderingContext2D) { g = ctx }

const paths = new Map<string, Path2D>()
/** Trazos fijos: se interpretan una vez y se reutilizan. No usar con medidas que cambian en cada cuadro. */
export function path(d: string): Path2D {
  let p = paths.get(d)
  if (!p) paths.set(d, p = new Path2D(d))
  return p
}

export function F(color: string | CanvasGradient, d: string) { g.fillStyle = color; g.fill(path(d)) }

export function L(color: string, width: number, d: string) {
  g.strokeStyle = color; g.lineWidth = width; g.lineCap = g.lineJoin = 'round'; g.stroke(path(d))
}

/** Trazo curvo con medidas que cambian en cada cuadro. */
export function curve(color: string, width: number, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number) {
  g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'
  g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(cx, cy, x1, y1); g.stroke()
}

export function oval(color: string, x: number, y: number, rx: number, ry: number, a = 0) {
  g.fillStyle = color; g.beginPath(); g.ellipse(x, y, Math.max(rx, .01), Math.max(ry, .01), a, 0, Math.PI * 2); g.fill()
}

export function pivot(x: number, y: number, a: number, draw: () => void, sx = 1, sy = 1) {
  g.save(); g.translate(x, y); g.rotate(a); g.scale(sx, sy); g.translate(-x, -y); draw(); g.restore()
}

/** Agrega un rectángulo de esquinas redondas al trazo actual (sin `roundRect`, que falta en teléfonos viejos). */
export function box(x: number, y: number, w: number, h: number, r: number) {
  r = Math.min(r, w / 2, h / 2)
  g.moveTo(x + r, y)
  g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r)
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath()
}

export function polygon(color: string | CanvasGradient, points: readonly (readonly number[])[]) {
  g.fillStyle = color; g.beginPath()
  for (const p of points) g.lineTo(p[0], p[1])
  g.closePath(); g.fill()
}
