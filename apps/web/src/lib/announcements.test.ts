import { describe, it, expect } from 'vitest'
import { BOARD_DATA, COSECHA_DECK, RIESGO_DECK, type BoardSpace, type GameState, type Player } from '@agropoly/game-engine'
import { cardAnnouncement, cardMoney, isLastRound, landingAnnouncement, lastRoundAnnouncement, ownerTag, viewerId } from './announcements'
import { cleanForSpeech } from './voice-lines'

const player = (id: string, name: string, extra: Partial<Player> = {}): Player =>
  ({ id, name, balance: 1000, bankrupt: false, isAI: id !== 'yo', position: 0, properties: [], jailFreeCards: 0, ...extra }) as Player

const yo = player('yo', 'Juan')
const chepe = player('ai', 'Chepe')
const players = [yo, chepe]
const prop = BOARD_DATA.find(s => s.type === 'prop')!
const owned = (ownerId: string, extra: Partial<BoardSpace> = {}) => ({ ...prop, ownerId, ...extra }) as BoardSpace
const rent = { youId: 'yo', pending: 'pay_rent', pendingAmount: 40 }
const free = { youId: 'yo', pending: 'end', pendingAmount: 0 }

describe('caer en una propiedad', () => {
  it('ajena: dice de quién es y cuántos fomentos se pagan', () => {
    const a = landingAnnouncement(owned('ai'), yo, players, rent)!
    expect(a.tone).toBe('bad')
    expect(a.title).toBe('Te toca pagar ƒ40')
    expect(cleanForSpeech(a.spoken)).toContain('es de Chepe. Tenés que pagar 40 fomentos')
  })
  it('tu mascota reacciona cuando pagás o cobrás, no cuando es entre otros', () => {
    expect(landingAnnouncement(owned('ai'), yo, players, rent)!.quote!.text).toContain('40')
    expect(landingAnnouncement(owned('yo'), chepe, players, rent)!.quote!.text).toContain('40')
    expect(landingAnnouncement(owned('ai'), yo, players, { ...rent, youId: null })!.quote).toBeUndefined()
  })
  it('propia: alivio por haberla comprado, sin cobro', () => {
    const a = landingAnnouncement(owned('yo'), yo, players, free)!
    expect(a.tone).toBe('relief')
    expect(a.spoken).toContain('buena decisión')
  })
  it('mía y cae otro: me paga', () => {
    expect(landingAnnouncement(owned('yo'), chepe, players, rent)!.title).toBe('Chepe te paga ƒ40')
  })
  it('hipotecada o sin cobro de las reglas: no se inventa una renta', () => {
    expect(landingAnnouncement(owned('ai', { mortgaged: true }), yo, players, free)!.tone).toBe('relief')
    expect(landingAnnouncement(owned('ai'), yo, players, free)).toBeNull()
    expect(landingAnnouncement({ ...prop, ownerId: null } as BoardSpace, yo, players, free)).toBeNull()
  })
  it('al pasar se rotula el dueño', () => {
    expect(ownerTag(owned('ai'), players, 'yo')).toEqual({ own: false, text: '🔒 Propiedad de Chepe' })
    expect(ownerTag(owned('yo'), players, 'yo')!.own).toBe(true)
  })
})

describe('dinero de las tarjetas', () => {
  const game = (climate: GameState['climate'], board: BoardSpace[] = []) => ({ players, board, climate })
  const cosecha = COSECHA_DECK.find(c => c.id === 'c01')!

  it('muestra lo que de verdad se cobra con el clima', () => {
    const money = cardMoney(cosecha, game('arcoiris'), 0)!
    expect(money.amount).toBe(400)
    expect(money.note).toContain('ƒ200 × 2')
    expect(cardAnnouncement(money, cosecha.title, yo, 'yo').title).toBe('Recibís ƒ400')
  })
  it('a otra persona se le nombra', () => {
    const pay = RIESGO_DECK.find(c => c.id === 'r03')!
    expect(cardAnnouncement(cardMoney(pay, game('sol'), 1)!, pay.title, chepe, 'yo').title).toBe('Chepe paga ƒ150')
  })
  it('el texto de "cada jugador" coincide con lo que se cobra', () => {
    for (const card of [...COSECHA_DECK, ...RIESGO_DECK]) {
      if (card.effect.action === 'collect_from_players') expect(card.text).toContain(`ƒ${card.effect.amount} de cada`)
    }
  })
  it('las tarjetas que no mueven dinero no anuncian nada', () => {
    expect(cardMoney(RIESGO_DECK.find(c => c.id === 'r01')!, game('sol'), 0)).toBeNull()
  })
  it('con varias personas en un aparato se habla por nombre', () => {
    expect(viewerId(players, 'solo')).toBe('yo')
    expect(viewerId([yo, player('b', 'Ana', { isAI: false })], 'solo')).toBeNull()
    expect(viewerId(players, 'multi', 'ai')).toBe('ai')
  })
})

describe('última ronda', () => {
  it('solo cuenta con límite de turnos y al llegar a él', () => {
    expect(isLastRound({ round: 9, turnLimit: 10 })).toBe(false)
    expect(isLastRound({ round: 10, turnLimit: 10 })).toBe(true)
    expect(isLastRound({ round: 50, turnLimit: 0 })).toBe(false)
  })
  it('se anuncia en pantalla y en voz', () => {
    const a = lastRoundAnnouncement()
    expect(a.title).toBe('¡Última ronda!')
    expect(a.spoken).toContain('patrimonio')
  })
})
