// Dibuja la tarjeta de resultado en un <canvas> 1200×628 (formato de vista previa de
// redes). Todo ocurre en el navegador: sin servidor ni servicios externos, y funciona
// sin conexión. Los textos y datos vienen de share-card.ts.

import boardFontUrl from '@fontsource/playfair-display/files/playfair-display-latin-900-normal.woff?url'
import { formatFomentos, truncateToWidth, type ShareCardModel } from './share-card'

export const CARD_WIDTH = 1200
export const CARD_HEIGHT = 628

const GOLD = '#F5C518'
const CREAM = '#FDF8EE'
const DARK = '#0D2B14'
const GREEN = '#1B6B2F'
const GREEN_LIGHT = '#2E8B4A'

const TITLE_FONT = "'AgropolyPlayfair', 'Playfair Display', Georgia, serif"
const BODY_FONT = "'DM Sans', system-ui, -apple-system, 'Segoe UI', sans-serif"
const MONO_FONT = "'Space Mono', ui-monospace, Menlo, Consolas, monospace"

let fontPromise: Promise<void> | null = null

/** Carga la tipografía del título desde el paquete local (no depende de Google Fonts). */
function ensureFonts(): Promise<void> {
  if (!fontPromise) {
    fontPromise = (async () => {
      try {
        const face = new FontFace('AgropolyPlayfair', `url(${boardFontUrl})`, { weight: '900' })
        await face.load()
        document.fonts.add(face)
      } catch { /* si falla, se usa el respaldo serif */ }
    })()
  }
  return fontPromise
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function fit(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  return truncateToWidth(text, maxWidth, s => ctx.measureText(s).width)
}

export function drawShareCard(
  ctx: CanvasRenderingContext2D,
  model: ShareCardModel,
  logo: HTMLImageElement | null,
): void {
  const W = CARD_WIDTH
  const H = CARD_HEIGHT

  // Fondo
  const bg = ctx.createLinearGradient(0, 0, 0, H)
  bg.addColorStop(0, DARK)
  bg.addColorStop(1, '#14401F')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)
  const glow = ctx.createRadialGradient(W / 2, 120, 20, W / 2, 120, 520)
  glow.addColorStop(0, 'rgba(245,197,24,0.22)')
  glow.addColorStop(1, 'rgba(245,197,24,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, H)

  // Marco dorado
  ctx.strokeStyle = 'rgba(245,197,24,0.65)'
  ctx.lineWidth = 4
  roundRect(ctx, 14, 14, W - 28, H - 28, 22)
  ctx.stroke()

  // Encabezado: logo + AGROPOLY + trofeo
  let x = 56
  if (logo) {
    const h = 54
    const w = (logo.width / logo.height) * h
    ctx.drawImage(logo, x, 34, w, h)
    x += w + 22
  }
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  ctx.fillStyle = GOLD
  ctx.font = `900 46px ${TITLE_FONT}`
  ctx.fillText('AGROPOLY', x, 82)
  ctx.textAlign = 'right'
  ctx.font = '60px sans-serif'
  ctx.fillText('🏆', W - 56, 86)

  // Titular y subtítulo
  ctx.textAlign = 'left'
  ctx.fillStyle = GOLD
  ctx.font = `900 62px ${TITLE_FONT}`
  ctx.fillText(fit(ctx, model.headline, W - 112), 56, 178)
  if (model.subline) {
    ctx.fillStyle = 'rgba(253,248,238,0.85)'
    ctx.font = `500 28px ${BODY_FONT}`
    ctx.fillText(fit(ctx, model.subline, W - 112), 56, 222)
  }

  // Filas de resultado
  const top = 252
  const rowH = 62
  model.rows.forEach((r, i) => {
    const y = top + i * rowH
    ctx.fillStyle = r.isWinner ? 'rgba(245,197,24,0.14)' : r.isHuman ? 'rgba(46,139,74,0.22)' : 'rgba(255,255,255,0.05)'
    roundRect(ctx, 56, y, W - 112, rowH - 10, 12)
    ctx.fill()
    if (r.isWinner || r.isHuman) {
      ctx.strokeStyle = r.isWinner ? 'rgba(245,197,24,0.5)' : 'rgba(76,175,112,0.6)'
      ctx.lineWidth = 2
      roundRect(ctx, 56, y, W - 112, rowH - 10, 12)
      ctx.stroke()
    }
    const mid = y + (rowH - 10) / 2
    ctx.textBaseline = 'middle'

    ctx.textAlign = 'left'
    ctx.font = '30px sans-serif'
    ctx.fillStyle = CREAM
    ctx.fillText(r.medal, 74, mid + 2)

    ctx.font = `700 28px ${BODY_FONT}`
    ctx.fillStyle = r.bankrupt ? 'rgba(253,248,238,0.5)' : GOLD
    const label = `${r.emoji} ${r.name}${r.isHuman ? ' (yo)' : ''}`
    ctx.fillText(fit(ctx, label, r.detail !== undefined ? 640 : 330), 132, mid + 1)

    if (r.detail !== undefined) {
      // Fila simple (reto diario): solo etiqueta a la derecha.
      ctx.textAlign = 'right'
      ctx.font = `700 26px ${BODY_FONT}`
      ctx.fillStyle = r.isWinner ? GOLD : 'rgba(253,248,238,0.75)'
      ctx.fillText(fit(ctx, r.detail, 300), W - 76, mid + 1)
      return
    }

    // Barra de patrimonio relativo
    const barX = 500, barW = 330, barH = 14
    ctx.fillStyle = 'rgba(255,255,255,0.1)'
    roundRect(ctx, barX, mid - barH / 2, barW, barH, 7)
    ctx.fill()
    if (r.barPct > 0) {
      const grad = ctx.createLinearGradient(barX, 0, barX + barW, 0)
      grad.addColorStop(0, GREEN)
      grad.addColorStop(1, r.isWinner ? GOLD : GREEN_LIGHT)
      ctx.fillStyle = grad
      roundRect(ctx, barX, mid - barH / 2, Math.max(14, barW * r.barPct), barH, 7)
      ctx.fill()
    }

    ctx.font = `400 22px ${MONO_FONT}`
    ctx.fillStyle = 'rgba(253,248,238,0.6)'
    ctx.fillText(`${r.propCount} prop.`, 852, mid + 1)

    ctx.textAlign = 'right'
    ctx.font = `700 28px ${MONO_FONT}`
    ctx.fillStyle = r.isWinner ? GOLD : CREAM
    ctx.fillText(formatFomentos(r.netWorth), W - 76, mid + 1)
  })

  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  if (model.hiddenCount > 0) {
    ctx.font = `400 20px ${BODY_FONT}`
    ctx.fillStyle = 'rgba(253,248,238,0.55)'
    ctx.fillText(`+${model.hiddenCount} jugador${model.hiddenCount === 1 ? '' : 'es'} más`, 60, top + model.rows.length * rowH + 10)
  }

  // Lo aprendido
  if (model.learned) {
    ctx.font = `600 24px ${BODY_FONT}`
    ctx.fillStyle = '#9BE3B0'
    ctx.fillText(fit(ctx, `📚 ${model.learned}`, W - 112), 56, 566)
  }

  // Pie
  ctx.font = `400 19px ${MONO_FONT}`
  ctx.fillStyle = 'rgba(253,248,238,0.55)'
  ctx.fillText(fit(ctx, model.footer, 640), 56, 604)
  ctx.textAlign = 'right'
  ctx.fillStyle = GOLD
  ctx.fillText(fit(ctx, model.url.replace(/^https?:\/\//, ''), 440), W - 56, 604)
}

/** Genera la imagen de la tarjeta (JPEG 92 %: ~5x más liviana que PNG, mejor para datos móviles). */
export async function renderShareCard(model: ShareCardModel): Promise<Blob> {
  const [, logo] = await Promise.all([ensureFonts(), loadImage('/logo-bfa.png')])
  const canvas = document.createElement('canvas')
  canvas.width = CARD_WIDTH
  canvas.height = CARD_HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D no disponible')
  drawShareCard(ctx, model, logo)
  return new Promise((resolve, reject) => {
    canvas.toBlob(b => (b ? resolve(b) : reject(new Error('No se pudo generar la imagen'))), 'image/jpeg', 0.92)
  })
}
