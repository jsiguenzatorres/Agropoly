// Tarjeta de resultado compartible — lógica pura (sin DOM): arma el modelo de la
// tarjeta y el texto para compartir. El dibujo está en share-card-render.ts.
//
// Privacidad: solo usa lo que ya se ve en la pantalla de victoria (apodos de jugador,
// patrimonio, propiedades). No incluye identificadores ni datos del dispositivo.

export const TOKEN_EMOJI: Record<string, string> = {
  maiz: '🌽', cafe: '☕', vaca: '🐄', tractor: '🚜', milpa: '🌿', pez: '🐟',
  verduras: '🍅', cerdo: '🐷', ternero: '🐮', ternera: '🐮',
}

export interface SharePlayer {
  name: string
  tokenId: string
  netWorth: number
  propCount: number
  bankrupt: boolean
}

export interface ShareInput {
  /** Jugadores en el mismo orden que la pantalla de victoria (mayor patrimonio primero). */
  players: SharePlayer[]
  winnerIndex: number
  /** Posición de quien comparte (null si no juega, p. ej. espectador). */
  humanIndex: number | null
  turns: number
  mode: 'solo' | 'multi'
  /** Nombres de los conceptos financieros practicados (modo educativo). */
  concepts: string[]
  url: string
}

export interface ShareRow {
  rank: number
  medal: string
  name: string
  emoji: string
  netWorth: number
  propCount: number
  bankrupt: boolean
  isWinner: boolean
  isHuman: boolean
  /** 0..1, patrimonio relativo al mayor de la partida. */
  barPct: number
  /** Si existe, la fila se dibuja en modo simple (sin barra ni patrimonio): se usa en el reto diario. */
  detail?: string
}

export interface ShareCardModel {
  headline: string
  subline: string | null
  rows: ShareRow[]
  hiddenCount: number
  learned: string | null
  footer: string
  url: string
  /** Texto para compartir (también sirve como descripción de la imagen). */
  text: string
}

export const MAX_ROWS = 4
export const MAX_NAME_CHARS = 18
export const FOOTER_TEXT = '© 2026 Banco de Fomento Agropecuario · El Salvador'
const MEDALS = ['🥇', '🥈', '🥉']

export function formatFomentos(n: number): string {
  const v = Math.round(n)
  const abs = Math.abs(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `${v < 0 ? '-' : ''}ƒ${abs}`
}

/** Recorta con "…" hasta que quepa en maxWidth según la función de medida. */
export function truncateToWidth(text: string, maxWidth: number, measure: (s: string) => number): string {
  if (measure(text) <= maxWidth) return text
  let t = text
  while (t.length > 1 && measure(`${t}…`) > maxWidth) t = t.slice(0, -1)
  return `${t.trimEnd()}…`
}

function cleanName(name: string): string {
  const n = name.replace(/\s+/g, ' ').trim()
  const chars = Array.from(n)
  return chars.length > MAX_NAME_CHARS ? `${chars.slice(0, MAX_NAME_CHARS - 1).join('').trimEnd()}…` : n || 'Jugador'
}

export function buildLearned(concepts: string[]): string | null {
  const list = concepts.map(c => c.trim()).filter(Boolean)
  if (list.length === 0) return null
  const shown = list.slice(0, 3).join(' · ')
  const extra = list.length > 3 ? ` +${list.length - 3}` : ''
  return `Aprendí: ${shown}${extra}`
}

/** Pone al ganador en el primer lugar (puede no ser el de mayor patrimonio si ganó por ser el último en pie). */
function winnerFirst(input: ShareInput): Pick<ShareInput, 'players' | 'winnerIndex' | 'humanIndex'> {
  const { players, winnerIndex, humanIndex } = input
  if (winnerIndex <= 0 || winnerIndex >= players.length) return { players, winnerIndex: Math.max(0, winnerIndex), humanIndex }
  const order = [winnerIndex, ...players.map((_, i) => i).filter(i => i !== winnerIndex)]
  return {
    players: order.map(i => players[i]),
    winnerIndex: 0,
    humanIndex: humanIndex === null ? null : order.indexOf(humanIndex),
  }
}

export function buildShareCardModel(input: ShareInput): ShareCardModel {
  const { players, winnerIndex, humanIndex } = winnerFirst(input)
  const total = players.length
  const best = Math.max(1, ...players.map(p => p.netWorth))

  const winner = players[winnerIndex] ?? players[0]
  const winnerName = winner ? cleanName(winner.name) : 'Jugador'
  const humanWon = humanIndex !== null && humanIndex === winnerIndex
  const human = humanIndex !== null ? players[humanIndex] : undefined

  let headline: string
  let subline: string | null
  if (humanWon && winner) {
    headline = '¡Gané AGROPOLY!'
    subline = `Patrimonio final ${formatFomentos(winner.netWorth)} · ${total} jugadores`
  } else if (human && humanIndex !== null) {
    headline = `${winnerName} ganó la partida`
    subline = `Terminé #${humanIndex + 1} de ${total} con ${formatFomentos(human.netWorth)}`
  } else {
    headline = `${winnerName} ganó la partida`
    subline = winner ? `Patrimonio final ${formatFomentos(winner.netWorth)} · ${total} jugadores` : null
  }

  // Siempre se muestra a quien comparte, aunque haya quedado fuera del top.
  let visible = players.map((_, i) => i).slice(0, MAX_ROWS)
  if (humanIndex !== null && !visible.includes(humanIndex)) {
    visible = [...visible.slice(0, MAX_ROWS - 1), humanIndex]
  }
  const rows: ShareRow[] = visible.map(i => {
    const p = players[i]
    return {
      rank: i + 1,
      medal: MEDALS[i] ?? `#${i + 1}`,
      name: cleanName(p.name),
      emoji: TOKEN_EMOJI[p.tokenId] ?? '🎲',
      netWorth: p.netWorth,
      propCount: p.propCount,
      bankrupt: p.bankrupt,
      isWinner: i === winnerIndex,
      isHuman: i === humanIndex,
      barPct: Math.max(0, Math.min(1, p.netWorth / best)),
    }
  })
  const hiddenCount = Math.max(0, total - rows.length)
  const learned = buildLearned(input.concepts)

  const textLines = [
    `🌽 AGROPOLY BFA — ${headline}`,
    subline,
    ...rows.map(r => `${r.medal} ${r.name} · ${formatFomentos(r.netWorth)}${r.bankrupt ? ' (quebrado)' : ''}`),
    learned,
    `Jugá AGROPOLY: ${input.url}`,
  ].filter((l): l is string => !!l)

  return {
    headline, subline, rows, hiddenCount, learned,
    footer: FOOTER_TEXT,
    url: input.url,
    text: textLines.join('\n'),
  }
}
