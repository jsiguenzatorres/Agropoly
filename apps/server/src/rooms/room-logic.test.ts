import { describe, it, expect } from 'vitest'
import {
  REACTIONS, isAllowedReaction, parseChatMode, RateLimiter, REACTION_COOLDOWN_MS,
  parseTurnSeconds, MIN_TURN_SECONDS, MAX_TURN_SECONDS, SAFE_AUTO_ACTIONS, NEVER_AUTO_MESSAGES,
  safeAutoAction, planAutopilot, planTradeResponse, AUTO_DELAY_MS, TRADE_SECONDS, TRADE_SECONDS_NO_TIMER, stepKey, deadlineFor,
  generateRoomCode, normalizeRoomCode, isRoomCode, ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH, rematchReady,
  RECONNECT_SECONDS,
} from './room-logic'

describe('reacciones cerradas (6.3)', () => {
  it('son exactamente 👏 😅 🌧️ 🌽', () => {
    expect([...REACTIONS]).toEqual(['👏', '😅', '🌧️', '🌽'])
  })
  it('acepta solo las de la lista', () => {
    for (const r of REACTIONS) expect(isAllowedReaction(r)).toBe(true)
    for (const bad of ['🔥', '💰', 'hola', '', '👏👏', '🌧', null, undefined, 5, {}]) expect(isAllowedReaction(bad)).toBe(false)
  })
  it('modo de chat: solo "reactions" cambia el valor por defecto', () => {
    expect(parseChatMode('reactions')).toBe('reactions')
    expect(parseChatMode('free')).toBe('free')
    expect(parseChatMode(undefined)).toBe('free')
    expect(parseChatMode('otra')).toBe('free')
  })
  it('el limitador deja pasar una por ventana y por jugador', () => {
    const rl = new RateLimiter(REACTION_COOLDOWN_MS)
    expect(rl.allow('a', 1000)).toBe(true)
    expect(rl.allow('a', 1000 + REACTION_COOLDOWN_MS - 1)).toBe(false)
    expect(rl.allow('b', 1100)).toBe(true)
    expect(rl.allow('a', 1000 + REACTION_COOLDOWN_MS)).toBe(true)
    rl.forget('a')
    expect(rl.allow('a', 1000 + REACTION_COOLDOWN_MS + 1)).toBe(true)
  })
})

describe('temporizador de turno (6.1)', () => {
  it('apagado por defecto y con valores raros', () => {
    for (const v of [undefined, null, 0, -5, NaN, Infinity, '60', {}]) expect(parseTurnSeconds(v)).toBe(0)
  })
  it('se acota a 30–180 s y se redondea', () => {
    expect(parseTurnSeconds(60)).toBe(60)
    expect(parseTurnSeconds(90.4)).toBe(90)
    expect(parseTurnSeconds(5)).toBe(MIN_TURN_SECONDS)
    expect(parseTurnSeconds(9999)).toBe(MAX_TURN_SECONDS)
  })
  it('deadlineFor: 0 sin temporizador', () => {
    expect(deadlineFor(1000, 0)).toBe(0)
    expect(deadlineFor(1000, 60)).toBe(61000)
  })
})

describe('piloto automático seguro', () => {
  it('cubre cada etapa del turno con una acción segura', () => {
    expect(safeAutoAction('roll', false)).toBe('roll_dice')
    expect(safeAutoAction('buy', false)).toBe('skip_buy')
    expect(safeAutoAction('pay_rent', false)).toBe('confirm_rent')
    expect(safeAutoAction('pay_tax', false)).toBe('confirm_tax')
    expect(safeAutoAction('cosecha', false)).toBe('draw_card')
    expect(safeAutoAction('riesgo', false)).toBe('draw_card')
    expect(safeAutoAction('apply_card', false)).toBe('apply_card')
    expect(safeAutoAction('jail_choice', false)).toBe('roll_for_jail')
    expect(safeAutoAction('end', false)).toBe('end_turn')
    expect(safeAutoAction('auction', true)).toBe('pass_auction')
    expect(safeAutoAction('roll', true)).toBe('pass_auction')
  })
  it('no hace nada al terminar la partida ni con etapas desconocidas', () => {
    expect(safeAutoAction('game_over', false)).toBeNull()
    expect(safeAutoAction('???', false)).toBeNull()
  })
  it('NUNCA compra: ante una propiedad libre siempre la descarta', () => {
    expect(safeAutoAction('buy', false)).not.toBe('confirm_buy')
    expect(safeAutoAction('buy', false)).toBe('skip_buy')
  })
  it('ninguna etapa produce una acción prohibida', () => {
    const stages = ['roll', 'buy', 'pay_rent', 'pay_tax', 'cosecha', 'riesgo', 'apply_card', 'jail_choice', 'end', 'auction', 'game_over']
    for (const s of stages) for (const auction of [false, true]) {
      const a = safeAutoAction(s, auction)
      if (a) {
        expect(SAFE_AUTO_ACTIONS).toContain(a)
        expect(NEVER_AUTO_MESSAGES).not.toContain(a)
      }
    }
    for (const forbidden of ['confirm_buy', 'build', 'place_bid', 'unmortgage', 'pay_jail_fine', 'propose_trade', 'accept_trade']) {
      expect(SAFE_AUTO_ACTIONS as readonly string[]).not.toContain(forbidden)
    }
  })
  const base = { now: 100_000, stepSince: 100_000, deadline: 0, actorConnected: true, pending: 'roll', hasAuction: false }
  it('con jugador conectado y sin temporizador, nunca actúa', () => {
    expect(planAutopilot({ ...base, now: 9_999_999 })).toBeNull()
  })
  it('con temporizador, actúa solo al vencer el plazo', () => {
    const deadline = 100_000 + 60_000
    expect(planAutopilot({ ...base, deadline, now: deadline - 1 })).toBeNull()
    expect(planAutopilot({ ...base, deadline, now: deadline })).toEqual({ action: 'roll_dice', reason: 'timeout' })
  })
  it('con jugador ausente, actúa tras una breve espera (sin esperar el plazo)', () => {
    const away = { ...base, actorConnected: false, deadline: 100_000 + 60_000 }
    expect(planAutopilot({ ...away, now: 100_000 + AUTO_DELAY_MS - 1 })).toBeNull()
    expect(planAutopilot({ ...away, now: 100_000 + AUTO_DELAY_MS })).toEqual({ action: 'roll_dice', reason: 'absent' })
  })
  it('simulación: un ausente completa un turno entero sin comprar', () => {
    // roll → (cae en propiedad libre) buy → skip_buy → auction → pass_auction → end → end_turn
    const seq = [['roll', false], ['buy', false], ['auction', true], ['end', false]] as const
    const acts = seq.map(([p, a]) => planAutopilot({ ...base, actorConnected: false, now: 1e9, pending: p, hasAuction: a })?.action)
    expect(acts).toEqual(['roll_dice', 'skip_buy', 'pass_auction', 'end_turn'])
  })
  it('intercambios: se rechazan si el destinatario está ausente o se agota el plazo', () => {
    expect(planTradeResponse({ now: 5000, since: 5000, responderConnected: false, turnSeconds: 0 })).toBeNull()
    expect(planTradeResponse({ now: 5000 + AUTO_DELAY_MS, since: 5000, responderConnected: false, turnSeconds: 0 })).toBe('reject_trade')
    const noTimer = { since: 5000, responderConnected: true, turnSeconds: 0 }
    expect(planTradeResponse({ ...noTimer, now: 5000 + TRADE_SECONDS_NO_TIMER * 1000 - 1 })).toBeNull()
    expect(planTradeResponse({ ...noTimer, now: 5000 + TRADE_SECONDS_NO_TIMER * 1000 })).toBe('reject_trade')
    expect(planTradeResponse({ now: 5000 + TRADE_SECONDS * 1000, since: 5000, responderConnected: true, turnSeconds: 90 })).toBe('reject_trade')
    expect(planTradeResponse({ now: 5000 + 31_000, since: 5000, responderConnected: true, turnSeconds: 30 })).toBe('reject_trade')
    expect(planTradeResponse({ now: 5000 + 29_000, since: 5000, responderConnected: true, turnSeconds: 30 })).toBeNull()
  })
  it('stepKey cambia con cualquier avance y se reinicia por partida', () => {
    const k = { phase: 'playing', turnCount: 3, currentPlayerIndex: 1, pending: 'roll', auctionBidderId: '', gameNumber: 1 }
    expect(stepKey(k)).toBe(stepKey({ ...k }))
    for (const patch of [{ turnCount: 4 }, { currentPlayerIndex: 2 }, { pending: 'buy' }, { auctionBidderId: 'x' }, { gameNumber: 2 }, { phase: 'game_over' }, { tradeKey: 'a>b' }]) {
      expect(stepKey({ ...k, ...patch })).not.toBe(stepKey(k))
    }
  })
  it('espera de reconexión de 2 minutos', () => { expect(RECONNECT_SECONDS).toBe(120) })
})

describe('código de sala (6.4)', () => {
  it('tiene 6 caracteres sin letras confusas', () => {
    for (let i = 0; i < 200; i++) {
      const c = generateRoomCode()
      expect(c).toHaveLength(ROOM_CODE_LENGTH)
      expect(isRoomCode(c)).toBe(true)
      expect(c).not.toMatch(/[O0I1]/)
    }
    expect(ROOM_CODE_ALPHABET).not.toMatch(/[O0I1]/)
  })
  it('es determinista con un generador fijo', () => {
    expect(generateRoomCode(() => 0)).toBe('AAAAAA')
    expect(generateRoomCode(() => 0.999999)).toBe('999999')
  })
  it('normaliza lo que se escribe o se pega', () => {
    expect(normalizeRoomCode(' ab-c 2 ')).toBe('ABC2')
    expect(normalizeRoomCode('x7k9\n')).toBe('X7K9')
    expect(normalizeRoomCode('')).toBe('')
  })
  it('isRoomCode rechaza largos y caracteres inválidos', () => {
    expect(isRoomCode('ABC')).toBe(false)
    expect(isRoomCode('ABCDE')).toBe(false)
    expect(isRoomCode('AB0D')).toBe(false)
    expect(isRoomCode('abcd')).toBe(false)
    expect(isRoomCode('K7P2QX')).toBe(true)
    expect(isRoomCode('K7P2')).toBe(false)
  })
})

describe('revancha (6.4)', () => {
  it('empieza cuando todos los conectados votaron', () => {
    expect(rematchReady(['a', 'b'], ['a', 'b'])).toBe(true)
    expect(rematchReady(['a'], ['a', 'b'])).toBe(false)
    expect(rematchReady(['a', 'b', 'x'], ['a', 'b'])).toBe(true)   // votos de quien se fue no estorban
    expect(rematchReady(['a'], ['a'])).toBe(false)                  // se necesitan al menos 2
    expect(rematchReady([], [])).toBe(false)
  })
})
