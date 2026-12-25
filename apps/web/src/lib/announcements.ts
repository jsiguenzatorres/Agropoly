// Qué se le dice a quien juega cuando hay dinero de por medio o se cae en una propiedad con dueño.
// Lógica pura: los montos se calculan igual que en el store y el servidor; aquí solo se anuncian.

import { CLIMATE_INFO, type BoardSpace, type Card, type GameState, type Player } from '@agropoly/game-engine'
import { DIALOGUES, type MascotId, type MascotLine } from './mascot-dialogues'
import { narratorFor } from './narrators'

export type Tone = 'good' | 'bad' | 'relief' | 'info'

export interface Announcement {
  tone: Tone
  icon: string
  title: string    // corto, se ve grande
  detail: string   // de quién o por qué
  spoken: string   // lo que narra la voz
  narrator: MascotId
  quote?: { who: string; text: string }   // reacción de tu mascota; se lee, no se narra
}

const NARRATOR: Record<Tone, MascotId> = {
  good: 'maicita', bad: 'don_fomento', relief: 'la_canche', info: 'la_vaquita',
}

function make(tone: Tone, icon: string, title: string, detail: string, spoken: string): Announcement {
  return { tone, icon, title, detail, spoken, narrator: NARRATOR[tone] }
}

const quoted = (a: Announcement, line: MascotLine): Announcement =>
  ({ ...a, quote: { who: narratorFor(line.id).name, text: line.text } })

const isOwnable = (s: BoardSpace) => s.type === 'prop' || s.type === 'station' || s.type === 'utility'

/** A quién se le habla de "vos". Con varias personas en un mismo aparato, se usan los nombres. */
export function viewerId(players: Player[], mode: 'solo' | 'multi', mySessionId?: string): string | null {
  if (mode === 'multi') return mySessionId ?? null
  const humans = players.filter(p => !p.isAI)
  return humans.length === 1 ? humans[0].id : null
}

/** Rótulo de dueño que se ve al pasar por una casilla. */
export function ownerTag(space: BoardSpace, players: Player[], moverId: string): { text: string; own: boolean } | null {
  if (!isOwnable(space) || !space.ownerId) return null
  const owner = players.find(p => p.id === space.ownerId)
  if (!owner || owner.bankrupt) return null
  const own = owner.id === moverId
  return { own, text: `${own ? '✅' : '🔒'} Propiedad de ${owner.name}${space.mortgaged ? ' · hipotecada' : ''}` }
}

/** Aviso al caer en una propiedad con dueño (la renta solo si las reglas la están cobrando). */
export function landingAnnouncement(
  space: BoardSpace, mover: Player, players: Player[],
  ctx: { youId: string | null; pending: string; pendingAmount: number },
): Announcement | null {
  if (!isOwnable(space) || !space.ownerId) return null
  const owner = players.find(p => p.id === space.ownerId)
  if (!owner || owner.bankrupt) return null
  const isYou = mover.id === ctx.youId

  if (owner.id === mover.id) {
    if (!isYou) return null
    return make('relief', '😌', '¡Qué alivio, es tuya!', `${space.name}: no pagás renta`,
      `¡Qué alivio! ${space.name} es tu propiedad. Te libraste de pagar renta: comprarla fue una buena decisión.`)
  }
  if (space.mortgaged) {
    if (!isYou) return null
    return make('relief', '🍀', 'No pagás renta', `${space.name} es de ${owner.name}, pero está hipotecada`,
      `${space.name} es de ${owner.name}, pero está hipotecada. Esta vez no pagás renta.`)
  }
  if (ctx.pending !== 'pay_rent') return null

  const rent = ctx.pendingAmount
  if (isYou) {
    return quoted(make('bad', '💸', `Te toca pagar ƒ${rent}`, `${space.name} es de ${owner.name}`,
      `Caíste en ${space.name}, que es de ${owner.name}. Tenés que pagar ƒ${rent} de renta.`),
      DIALOGUES.pay_to_other(mover.tokenId, owner.name, rent))
  }
  if (owner.id === ctx.youId) {
    return quoted(make('good', '🤑', `${mover.name} te paga ƒ${rent}`, `Cayó en tu propiedad: ${space.name}`,
      `¡Buenas noticias! ${mover.name} cayó en ${space.name}, que es tu propiedad, y te paga ƒ${rent}.`),
      DIALOGUES.receive_from_other(owner.tokenId, mover.name, rent))
  }
  return make('info', '🤝', `${mover.name} paga ƒ${rent}`, `${space.name} es de ${owner.name}`,
    `${mover.name} cayó en ${space.name}, de ${owner.name}, y paga ƒ${rent}.`)
}

export interface CardMoney {
  amount: number   // positivo se recibe, negativo se paga
  note: string     // por qué el monto no es el de la tarjeta, o de dónde sale
}

/** Dinero que mueve una tarjeta; null si la tarjeta no mueve dinero. */
export function cardMoney(
  card: Card, game: Pick<GameState, 'players' | 'board' | 'climate'>, playerIndex: number,
): CardMoney | null {
  const player = game.players[playerIndex]
  if (!player) return null
  const effect = card.effect
  switch (effect.action) {
    case 'collect': {
      // El clima solo modifica los cobros de Cosecha
      const climate = card.type === 'cosecha' && game.climate ? CLIMATE_INFO[game.climate] : null
      const mult = climate?.multiplier ?? 1
      return {
        amount: Math.round(effect.amount * mult),
        note: climate && mult !== 1 ? `ƒ${effect.amount} × ${mult} por el clima (${climate.label})` : '',
      }
    }
    case 'pay':
      return {
        amount: -effect.amount,
        note: player.balance < effect.amount ? 'No alcanza el saldo: se liquidan los bienes' : '',
      }
    case 'collect_from_players': {
      const amount = game.players
        .filter(p => p.id !== player.id && !p.bankrupt)
        .reduce((sum, p) => sum + Math.min(p.balance, effect.amount), 0)
      return { amount, note: `ƒ${effect.amount} de cada jugador` }
    }
    case 'pay_per_building': {
      const total = game.board.reduce((sum, sp) => {
        const n = sp.ownerId === player.id ? sp.buildings ?? 0 : 0
        return sum + (n === 0 ? 0 : n < 5 ? n * effect.house : effect.hotel)
      }, 0)
      return { amount: -total, note: total === 0 ? 'Sin mejoras no se paga nada' : 'Por las mejoras construidas' }
    }
    default:
      return null
  }
}

export function cardAnnouncement(
  money: CardMoney, cardTitle: string, player: Player, youId: string | null,
): Announcement {
  const isYou = player.id === youId
  const detail = money.note ? `${cardTitle} · ${money.note}` : cardTitle
  const n = Math.abs(money.amount)
  if (money.amount === 0) {
    const title = isYou ? 'No pagás nada' : `${player.name} no paga nada`
    return make('info', '🍀', title, detail, `${title}.`)
  }
  const receives = money.amount > 0
  const title = isYou
    ? `${receives ? 'Recibís' : 'Pagás'} ƒ${n}`
    : `${player.name} ${receives ? 'recibe' : 'paga'} ƒ${n}`
  return make(isYou ? (receives ? 'good' : 'bad') : 'info', receives ? '💰' : '💸', title, detail, `${title}.`)
}

export const isLastRound = (game: Pick<GameState, 'turnLimit' | 'round'>) =>
  !!game.turnLimit && (game.round ?? 1) >= game.turnLimit

export function lastRoundAnnouncement(): Announcement {
  return make('info', '🏁', '¡Última ronda!', 'Al terminar, gana quien tenga más patrimonio',
    '¡Última ronda! Al terminar, gana quien tenga más patrimonio.')
}

export function taxAnnouncement(player: Player, amount: number, youId: string | null): Announcement {
  const isYou = player.id === youId
  const title = isYou ? `Pagás ƒ${amount} de impuesto` : `${player.name} paga ƒ${amount} de impuesto`
  return make(isYou ? 'bad' : 'info', '🧾', title, 'Los impuestos sostienen el país', `${title}.`)
}
