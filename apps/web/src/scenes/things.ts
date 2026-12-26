// Utilería de las escenas de las casillas. Cada pieza se dibuja parada en (0, 0), a 150 puntos por metro.
import type { TokenId } from '@agropoly/game-engine'
import { bentLeaf } from '../intro/leaf'
import { noise } from '../intro/motion'
import { box, curve, F, g, L, oval, polygon } from '../intro/pen'
import { corn, leaf, place, rect, write } from './props'
import { grass, type Hour, type Stage } from './stage'

const PI = Math.PI

/** El campo de siempre: cielo, surcos, zacate y la milpa al fondo. */
export function pasture(st: Stage, t: number, light: Hour, o: { sun?: readonly [number, number]; rays?: number; milpa?: boolean; tuft?: string } = {}) {
  st.sky(light, t, { sun: o.sun ?? [-.12, .16], rays: o.rays ?? 1 }); st.ground(light, { from: 1.2 }); grass(st, 34, 5, o.tuft ?? '#8FB52C', t, 0)
  if (o.milpa === false) return
  for (let i = 0; i < 26; i++) corn(st, st.x((i % 13 - 6) * 1.15 + noise(i) * .5), 2.6 + Math.floor(i / 13) * 1.4 + noise(i + 5) * .4, 1.45 + .4 * noise(i + 2), { lean: .05 * Math.sin(t * 2 + i) })
}

/** Una mascota que no sea la ficha de quien juega, para que no salga repetida. */
export const mascot = (mine: TokenId, want: 'ternero' | 'ternera'): TokenId => mine !== want ? want : want === 'ternero' ? 'ternera' : 'ternero'

// ── Inicio ──
/** El arco de salida: dos postes y el letrero con la hoja del BFA a cada lado. */
export function goArch(word: string) {
  for (const x of [-190, 174]) { rect('#7A4B22', x, -300, 16, 300, 5); rect('#5E381A', x + 10, -300, 6, 300, 3) }
  rect('rgba(0,0,0,.22)', -210, -370, 424, 104, 18); rect('#0F5A2A', -218, -380, 436, 104, 18); rect('#1E8A40', -208, -372, 416, 88, 13)
  write(word, 0, -326, 68, '#FFFFFF', 'center', 260)
  leaf(-170, -328, 68, -.12); leaf(170, -328, 68, .12)
}

// ── Tarjeta Cosecha ──
/** La tarjeta. `face` de 0 (boca abajo) a 1 (de frente): da media vuelta sobre sí misma. */
export function card(face: number) {
  const turn = Math.cos(face * PI), front = turn < 0
  g.save(); g.scale(Math.max(.06, Math.abs(turn)), 1)
  rect('rgba(0,0,0,.25)', -68, -198, 150, 206, 16); rect(front ? '#FFF8E6' : '#0F6B34', -75, -205, 150, 206, 16)
  if (front) {
    rect('#E27A3F', -63, -193, 126, 120, 10); leaf(0, -133, 86)
    write('COSECHA', 0, -48, 28, '#0D3B1C'); write('¿premio o gasto?', 0, -20, 16, '#C8471F', 'center', 130)
  } else { rect('#1E8A40', -63, -193, 126, 182, 10); leaf(0, -102, 100) }
  g.restore()
}

// ── Impuesto Agrario ──
export function school() {
  rect('#F6E9C9', -170, -150, 340, 150, 4); rect('#2B6FA8', -170, -28, 340, 28); polygon('#B5532D', [[-196, -146], [-156, -212], [156, -212], [196, -146]])
  rect('#16486F', -82, -197, 164, 42, 7); write('ESCUELA', 0, -176, 30, '#FFFFFF')
  for (const x of [-126, -64, 80, 136]) rect('#8CCBDD', x - 22, -108, 44, 44, 4)
  rect('#7A4B22', -22, -102, 44, 102, 3); oval('#E7AE47', 12, -52, 3.4, 3.4)
  rect('#7A4B22', 128, -330, 7, 120)
  for (const [y, c] of [[-330, '#1C5FA8'], [-314, '#FFFFFF'], [-298, '#1C5FA8']] as const) polygon(c, [[135, y], [204, y + 4], [204, y + 20], [135, y + 16]])
}
/** Carreta de madera cargada de maíz; `roll` = giro de la rueda pintada. */
export function cart(roll: number) {
  rect('#8A5A2B', -110, -96, 210, 17, 5)
  for (let i = 0; i < 8; i++) rect('#C98B45', -102 + i * 27, -138, 10, 44, 3)
  rect('#C98B45', -112, -144, 214, 12, 4)
  for (let i = 0; i < 9; i++) { oval('#F0C64A', -90 + i * 22, -154 - 8 * (i % 2), 11, 24, .5 - i * .1); bentLeaf({ x: -90 + i * 22, y: -140, angle: -PI / 2 + .4 - i * .1, length: 32, bend: .4, width: .5, side: 1 }) }
  curve('#8A5A2B', 10, 96, -88, 134, -90, 166, -98)
  oval('#7A4B22', -8, -50, 50, 50); oval('#E7AE47', -8, -50, 41, 41)
  for (let i = 0; i < 8; i++) place(-8, -50, 1, i * PI / 4 + roll, () => rect(i % 2 ? '#1C8A4A' : '#C8471F', -4, 0, 8, 41))
  oval('#7A4B22', -8, -50, 12, 12)
}

// ── Impuesto de Lujo ──
export function pickup() {
  place(0, -12, 1, 0, () => {
    F('#B01E2E', 'M-168 -34C-172 -64 -166 -76 -150 -78L-40 -80L-20 -122C-16 -130 -10 -132 0 -132L58 -132C68 -132 74 -128 80 -120L104 -82L150 -74C166 -70 172 -56 170 -30L-168 -30Z')
    F('#DB3546', 'M-164 -60C-164 -72 -160 -76 -150 -76L-40 -78L102 -80L148 -72C158 -70 164 -64 166 -54Z')
    F('#BFE6F2', 'M-26 -84L-8 -120C-6 -124 -2 -125 2 -125L24 -125L24 -84Z'); F('#BFE6F2', 'M32 -125L56 -125C64 -125 68 -122 72 -116L92 -84L32 -84Z')
    g.save(); g.globalAlpha *= .7; polygon('#FFFFFF', [[36, -84], [56, -125], [64, -124], [46, -84]]); g.restore()
    rect('#F4F6F8', 150, -48, 26, 14, 4); rect('#F4F6F8', -178, -48, 22, 14, 4); oval('#FFF3B0', 160, -62, 9, 8); rect('#8E1220', -164, -40, 330, 4)
    for (const x of [-104, 106]) {
      oval('#1F232B', x, -22, 34, 34); oval('#E9EDF2', x, -22, 22, 22)
      for (let i = 0; i < 6; i++) place(x, -22, 1, i * PI / 3, () => rect('#9AA5B1', -3, 0, 6, 20))
      oval('#FFFFFF', x, -22, 6, 6)
    }
    for (const s of [-1, 1]) F('#FFD04A', s < 0 ? 'M26 -134C-2 -176 -48 -168 -40 -140C-36 -126 0 -126 26 -134Z' : 'M26 -134C54 -176 100 -168 92 -140C88 -126 52 -126 26 -134Z')
    oval('#E7AE47', 26, -136, 13, 11)
  })
}
export function priceTag(price: string) {
  curve('#F4E3C1', 3, -66, -40, -96, -70, -120, -56); F('#FFF8E6', 'M-72 -46L-44 -70L92 -70L92 70L-44 70L-72 46Z'); oval('#7B2A5C', -52, 0, 7, 7)
  write(price, 20, -14, 44, '#B01E2E', 'center', 116); write('¡solo hoy!', 20, 28, 20, '#5C2610', 'center', 116)
}
/** Reloj de las 24 horas de espera. */
export function clock(spin: number) {
  oval('#0F5A2A', 0, 0, 58, 58); oval('#FFF8E6', 0, 0, 48, 48)
  for (let i = 0; i < 12; i++) place(0, 0, 1, i * PI / 6, () => rect('#0F5A2A', -2, -44, 4, 8, 2))
  place(0, 0, 1, spin, () => rect('#C8471F', -3, -36, 6, 38, 3)); place(0, 0, 1, spin / 12, () => rect('#0F5A2A', -4, -26, 8, 28, 3)); oval('#0F5A2A', 0, 0, 6, 6)
  write('24 h', 0, 24, 19, '#0F5A2A')
}

// ── Canal BFA ──
export function boothBack() { rect('#F7EED8', -150, -262, 300, 262, 6); rect('#2F3E36', -122, -204, 244, 118, 6) }
export function boothFront(sign: string) {
  for (const x of [-146, 136]) rect('#8A5A2B', x, -262, 10, 170, 3)
  rect('#A9753F', -152, -100, 304, 18, 4); rect('#8A5A2B', -140, -82, 280, 82, 3)
  for (let i = 0; i < 7; i++) rect('#A9753F', -132 + i * 39, -74, 30, 68, 3)
  for (let i = 0; i < 10; i++) { const x = -175 + i * 35, c = i % 2 ? '#FFFFFF' : i % 4 ? '#F28C28' : '#2C9A46'; polygon(c, [[x + 8, -262], [x + 40, -262], [x + 35, -214], [x, -214]]); oval(c, x + 17.5, -214, 17.5, 12) }
  rect('#0F5A2A', -160, -328, 320, 60, 10); rect('#1E8A40', -154, -322, 308, 48, 8); write(sign, 22, -298, 32, '#FFFFFF', 'center', 210); leaf(-120, -298, 38)
  leaf(-104, -42, 40); write('Pagos · Retiros · Ahorro', 26, -41, 19, '#FFF3D0', 'center', 180)
}
export function phone() { rect('#1F2937', -28, -52, 56, 104, 10); rect('#EAF6EA', -22, -44, 44, 86, 5); leaf(0, -6, 32) }
/** Globo de quien llama. El pico apunta hacia abajo a la izquierda. */
export function bubble(first: string, second: string) {
  rect('rgba(0,0,0,.18)', -144, -54, 300, 116, 24); rect('#FFFFFF', -150, -60, 300, 116, 24); polygon('#FFFFFF', [[-92, 50], [-48, 54], [-120, 96]])
  write(first, 0, -20, 27, '#4A3A3A', 'center', 270); write(second, 0, 18, 27, '#4A3A3A', 'center', 270)
}
export function stamp(word: string) {
  rect('#FFF2F2', -82, -38, 164, 76, 14); g.strokeStyle = '#D7263D'; g.lineWidth = 8; g.beginPath(); box(-82, -38, 164, 76, 14); g.stroke(); write(word, 0, 3, 50, '#D7263D', 'center', 146)
}

// ── Servicio BFA ──
export function clipboard(checks: number) {
  rect('#8A5A2B', -36, -50, 72, 96, 6); rect('#FFFDF4', -29, -38, 58, 76, 3); rect('#9AA5B1', -14, -58, 28, 16, 5)
  for (let i = 0; i < 3; i++) { const y = -24 + i * 22; if (checks > i) L('#2C9A46', 5, `M-20 ${y}L-13 ${y + 7}L-3 ${y - 8}`); else rect('#D5DCD2', -20, y - 5, 14, 12, 2); rect('#C7CFC4', 2, y - 4, 22, 7, 3) }
}
/** Lupa: en la milpa deja ver la raíz y la lombriz; en el corral, que la res está sana. */
export function lens(cattle: boolean, t: number) {
  place(0, 0, 1, .55, () => rect('#8A5A2B', -11, 62, 22, 76, 8))
  g.save(); g.beginPath(); g.arc(0, 0, 70, 0, PI * 2); g.clip()
  if (cattle) {
    rect('#E9F6EE', -72, -72, 144, 144); const beat = 1 + .1 * Math.max(0, Math.sin(t * 7))
    place(-8, 0, beat, 0, () => F('#DB3546', 'M0 26C-44 -2 -40 -34 -18 -34C-8 -34 -2 -28 0 -20C2 -28 8 -34 18 -34C40 -34 44 -2 0 26Z'))
    L('#FFFFFF', 5, 'M-30 -8L-18 -8L-12 -20L-2 6L6 -12L12 -8L20 -8')
    oval('#2C9A46', 34, 30, 19, 19); L('#FFFFFF', 6, 'M25 30L31 37L44 22')
  } else {
    const soil = g.createRadialGradient(0, 0, 8, 0, 0, 74); soil.addColorStop(0, '#A9764A'); soil.addColorStop(1, '#7F5230'); rect(soil, -72, -72, 144, 144)
    curve('#EBD3A8', 13, -84, -22, -30, -22, 12, 38); curve('#EBD3A8', 8, -36, -18, 8, -30, 62, -22)
    const w = 4 * Math.sin(t * 5)
    L('#E98F8F', 22, `M-42 ${46 + w}C-30 ${16 - w} -4 ${18 + w} 8 34C18 ${50 - w} 40 42 38 10`)
    oval('#2A160C', 30, 2, 4, 5.4); oval('#2A160C', 45, 2, 4, 5.4); curve('#A34F4F', 3.5, 30, 14, 37, 22, 45, 14)
  }
  g.restore()
  g.strokeStyle = '#E7AE47'; g.lineWidth = 13; g.beginPath(); g.arc(0, 0, 70, 0, PI * 2); g.stroke()
  g.save(); g.globalAlpha *= .6; curve('#FFFFFF', 8, -42, -28, -30, -48, -8, -54); g.restore()
}

// ── Feria del Campo ──
/** Rueda de la feria; `turn` la hace girar y las canastas siempre cuelgan derechas. */
export function wheel(turn: number) {
  const R = 210, Y = -R - 50
  for (const a of [-1, 1]) curve('#8FA0D8', 13, 0, Y, a * 55, Y / 2, a * 116, 0)
  g.strokeStyle = '#C9D3FF'; for (const [r, w] of [[R, 7], [R - 26, 3.5]]) { g.lineWidth = w; g.beginPath(); g.arc(0, Y, r, 0, PI * 2); g.stroke() }
  g.lineWidth = 3.5; for (let i = 0; i < 12; i++) { const a = i * PI / 6 + turn; g.beginPath(); g.moveTo(0, Y); g.lineTo(Math.cos(a) * R, Y + Math.sin(a) * R); g.stroke() }
  for (let i = 0; i < 24; i++) {
    const a = i * PI / 12 + turn, x = Math.cos(a) * R, y = Y + Math.sin(a) * R, c = ['255,208,74', '255,120,90', '120,230,150', '140,200,255'][i % 4], glow = g.createRadialGradient(x, y, 1, x, y, 24)
    glow.addColorStop(0, `rgba(${c},.95)`); glow.addColorStop(1, `rgba(${c},0)`); g.fillStyle = glow; g.fillRect(x - 25, y - 25, 50, 50); oval('#FFFBE8', x, y, 5, 5)
  }
  for (let i = 0; i < 8; i++) { const a = i * PI / 4 + turn; place(Math.cos(a) * R, Y + Math.sin(a) * R, 1, .08 * Math.sin(turn * 9 + i), () => { F(['#F28C28', '#2C9A46', '#D6336C', '#2B8FD0'][i % 4], 'M-24 14L24 14L19 42C9 50 -9 50 -19 42Z'); curve('#FFFFFF', 3, -20, 14, 0, -6, 20, 14) }) }
  oval('#FFD04A', 0, Y, 26, 26); leaf(0, Y, 32)
}
export function marketStall() {
  for (const x of [-132, 123]) rect('#7A4B22', x, -232, 9, 232)
  rect('#A9753F', -136, -86, 272, 15, 3); rect('#8A5A2B', -126, -71, 252, 71)
  for (let i = 0; i < 9; i++) { const x = -150 + i * 33, c = i % 2 ? '#FFF7E3' : '#D6336C'; polygon(c, [[x + 5, -268], [x + 34, -268], [x + 35, -232], [x, -232]]); oval(c, x + 17.5, -232, 17.5, 11) }
  for (const [i, x] of [-102, -62, 62, 102].entries()) oval(['#F0C64A', '#E27A3F', '#A4C639', '#F0C64A'][i], x, -99, 19, 15)
  write('Del campo a tu mesa', 0, -35, 21, '#FFF3D0', 'center', 236)
}
/** Cartelito sobre un palo. */
export function tag(word: string) { rect('#7A4B22', -4, -30, 8, 30); rect('#0F5A2A', -64, -68, 128, 42, 9); rect('#1E8A40', -59, -64, 118, 34, 7); write(word, 0, -46, 24, '#FFFFFF', 'center', 108) }
/** Banderines de lado a lado, en coordenadas de pantalla. */
export function bunting(w: number, y: number, sag: number, t: number) {
  const size = Math.max(11, w / 70)
  curve('#E8DDF5', 2, -10, y, w / 2, y + sag * 2, w + 10, y - 6)
  const n = Math.max(8, Math.round(w / (size * 3)))
  for (let i = 1; i < n; i++) {
    const u = i / n, x = u * (w + 20) - 10, yy = (1 - u) ** 2 * y + 2 * u * (1 - u) * (y + sag * 2) + u * u * (y - 6), c = ['#F28C28', '#D6336C', '#2C9A46', '#FFD04A', '#2B8FD0'][i % 5], a = .12 * Math.sin(t * 3 + i)
    place(x, yy, size / 14, a, () => polygon(c, [[-14, 0], [14, 1], [13, 26], [7, 20], [0, 28], [-7, 20], [-13, 26]]))
  }
}
