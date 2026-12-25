// La subasta como escena: Don Fomento de subastador, los participantes sentados con su paleta,
// un medidor de quién va dando más y el festejo de quien se queda con la propiedad.

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AUCTION_MIN_BID } from '@agropoly/game-engine'
import { useGameSource } from '../../store/useGameSource'
import { usePresentationStore } from '../../store/presentationStore'
import { advanceFloor, closeFloor, type Floor, type Sale } from '../../lib/auction-floor'
import { speak, stopSpeech } from '../../lib/speech'
import { sfx } from '../../lib/sfx'
import { TokenIcon } from './TokenIcon'
import { ContractCard } from './ContractCard'
import { DonFomentoSVG } from './MascotOverlay'
import { Confetti } from './Confetti'
import { TurnTimerChip } from './MultiStatus'
import { AuctionCoach } from './CoachCard'

const SALE_MS = 6000
const RAISES = [10, 25, 50, 100]

const KEYFRAMES = `
@keyframes auction-gavel { 0% { transform: rotate(-55deg); } 45% { transform: rotate(20deg); } 100% { transform: rotate(0deg); } }
@keyframes auction-pop   { 0% { transform: scale(0.6); } 60% { transform: scale(1.18); } 100% { transform: scale(1); } }
@keyframes auction-point { 0%, 100% { translate: 0 0; } 50% { translate: 0 5px; } }
@keyframes auction-stamp { 0% { transform: scale(3) rotate(-25deg); opacity: 0; } 100% { transform: scale(1) rotate(-8deg); opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .auction-anim { animation: none !important; transition: none !important; } }
`

export function AuctionStage({ mode }: { mode: 'solo' | 'multi' }) {
  const { game, auction, placeBid, passAuction, mySessionId } = useGameSource(mode)
  const [floor, setFloor] = useState<Floor | null>(null)
  const [sale, setSale] = useState<Sale | null>(null)
  const [custom, setCustom] = useState('')
  const floorRef = useRef<Floor | null>(null)

  const key = auction
    ? `${auction.spaceId}|${auction.currentBid}|${auction.highBidderId}|${auction.currentBidderId}|${auction.participants.join()}`
    : ''

  useEffect(() => {
    if (!game) return
    const prev = floorRef.current
    const balances = Object.fromEntries(game.players.map(p => [p.id, p.balance]))
    if (auction) {
      const next = advanceFloor(prev, auction, {
        spaceName: game.board[auction.spaceId]?.name ?? '',
        names: Object.fromEntries(game.players.map(p => [p.id, p.name])),
        balances,
        minBid: AUCTION_MIN_BID,
      })
      floorRef.current = next
      setFloor(next)
      setSale(null)
      if (next.call !== prev?.call) speak(next.call, { mascot: 'don_fomento', rate: 1.1 })
      if (prev && next.hits !== prev.hits) sfx.click()
    } else if (prev) {
      floorRef.current = null
      const space = game.board[prev.spaceId]
      const result = closeFloor(prev, space?.ownerId || null, balances)
      setSale(result)
      const winner = game.players.find(p => p.id === result.winnerId)
      if (winner) {
        sfx.win()
        speak(`¡Vendido! ${space?.name} es de ${winner.name} por ƒ${result.price}. ¡Felicidades!`, { mascot: 'don_fomento' })
      } else {
        speak(`Sin ofertas. ${space?.name} queda en el Banco.`, { mascot: 'don_fomento' })
      }
    }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps

  // Al cambiar la oferta o el turno, el monto escrito deja de valer
  useEffect(() => { setCustom('') }, [floor?.amount, floor?.turn])

  // Mientras la subasta está en pantalla, narradores y computadora no se meten
  const open = !!auction || !!sale
  const setBusy = usePresentationStore(s => s.setBusy)
  useEffect(() => {
    setBusy('auction', open, Infinity)
    return () => setBusy('auction', false)
  }, [open, setBusy])

  useEffect(() => {
    if (!sale) return
    const t = setTimeout(() => setSale(null), SALE_MS)
    return () => clearTimeout(t)
  }, [sale])

  // El brazo del subastador apunta al asiento de quien va ganando
  const handRef = useRef<HTMLSpanElement>(null)
  const seatRefs = useRef<Record<string, HTMLDivElement | null>>({})
  const [angle, setAngle] = useState(90)
  const leader = floor?.leader ?? null
  useLayoutEffect(() => {
    const hand = handRef.current?.getBoundingClientRect()
    const seat = leader ? seatRefs.current[leader]?.getBoundingClientRect() : undefined
    if (!hand || !seat) { setAngle(90); return }
    const dx = seat.left + seat.width / 2 - (hand.left + hand.width / 2)
    const dy = seat.top + seat.height / 2 - (hand.top + hand.height / 2)
    setAngle(Math.round(Math.atan2(dy, dx) * 180 / Math.PI))
  }, [leader, floor?.seats.length])

  if (!game || !open || !floor) return null

  const space = game.board[floor.spaceId]
  const player = (id: string | null) => game.players.find(p => p.id === id)

  if (sale) {
    const winner = player(sale.winnerId)
    return (
      <Shell>
        {winner && <Confetti />}
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center gap-4 text-center px-6" data-testid="auction-sale">
          <p
            className="auction-anim font-display font-black text-5xl sm:text-6xl text-bfa-gold-500 border-4 border-bfa-gold-500 rounded-xl px-5 py-1"
            style={{ animation: 'auction-stamp 0.45s ease-out both' }}
          >
            {winner ? '¡VENDIDO!' : 'SIN OFERTAS'}
          </p>
          {winner && <TokenIcon id={winner.tokenId} size={140} hop />}
          {winner ? (
            <>
              <p className="text-bfa-cream text-2xl font-display font-bold">🏆 {winner.name}</p>
              <p className="text-bfa-cream/80 text-sm">se queda con <strong className="text-bfa-gold-500">{space?.name}</strong></p>
              <p className="text-bfa-cream/80 text-sm font-mono">por ƒ{sale.price}</p>
            </>
          ) : (
            <p className="text-bfa-cream/80 text-sm">{space?.name} queda libre, en el Banco.</p>
          )}
          <button onClick={() => { stopSpeech(); setSale(null) }} className="btn-gold mt-2 px-8">Continuar</button>
        </div>
      </Shell>
    )
  }

  const bidder = player(floor.turn)
  const myTurn = !!bidder && (mode === 'multi' ? bidder.id === mySessionId : !bidder.isAI)
  const top = Math.max(space?.price ?? 1, floor.amount, 1)
  const ranking = [...floor.seats].sort((a, b) => (floor.bids[b] ?? 0) - (floor.bids[a] ?? 0))
  const minBid = floor.amount + AUCTION_MIN_BID
  const typed = Number(custom)
  const typedOk = !!bidder && Number.isInteger(typed) && typed >= minBid && typed <= bidder.balance

  return (
    <Shell>
      <div className="relative z-10 flex-1 flex flex-col gap-2 p-3" data-testid="auction-stage">
        <header className="text-center">
          <p className="text-bfa-gold-500 font-display tracking-[0.25em] text-xs">🔨 SUBASTA BFA</p>
          <p className="text-bfa-cream font-display font-bold text-lg leading-tight">{space?.name}</p>
          <p className="text-bfa-cream/50 text-[11px] font-mono">precio de lista ƒ{space?.price}</p>
          {mode === 'multi' && <TurnTimerChip />}
        </header>

        {/* Subastador */}
        <div className="flex items-end gap-2">
          <div className="relative shrink-0 w-[68px] h-[100px]">
            <div className="absolute bottom-0 left-0 origin-bottom-left scale-[0.62]"><DonFomentoSVG mood="excited" /></div>
            <span
              key={floor.hits}
              className="auction-anim absolute -right-2 bottom-3 text-2xl origin-bottom-left"
              style={{ animation: floor.hits ? 'auction-gavel 0.45s ease-out' : undefined }}
            >🔨</span>
          </div>
          <div className="flex-1 rounded-2xl rounded-bl-none bg-white/95 text-[#1A2E1A] px-3 py-2 shadow-lg">
            <p className="text-[10px] font-extrabold text-bfa-green-500">Don Fomento · Subastador</p>
            <p className="text-sm font-semibold leading-snug" aria-live="polite">{floor.call}</p>
          </div>
          <span
            ref={handRef}
            aria-hidden="true"
            className="auction-anim shrink-0 text-2xl transition-transform duration-500"
            style={{ transform: `rotate(${angle}deg)`, opacity: floor.leader ? 1 : 0 }}
          >👉</span>
        </div>

        {/* Oferta actual */}
        <div className="text-center rounded-xl border-2 border-bfa-gold-500/60 bg-black/40 py-1.5">
          <p className="text-bfa-cream/50 text-[10px] font-mono tracking-widest">OFERTA ACTUAL</p>
          <p
            key={floor.amount}
            className="auction-anim text-bfa-gold-500 font-display font-black text-4xl leading-none"
            style={{ animation: 'auction-pop 0.35s ease-out' }}
          >
            ƒ{floor.amount}
          </p>
          <p className="text-bfa-cream/80 text-xs">{floor.leader ? `👑 ${player(floor.leader)?.name}` : 'Todavía nadie ofrece'}</p>
        </div>

        {/* Participantes sentados */}
        <div className="flex flex-wrap justify-center gap-2 pt-3">
          {floor.seats.map(id => {
            const p = player(id)
            if (!p) return null
            const out = floor.passed.includes(id)
            const winning = floor.leader === id
            const turn = floor.turn === id
            return (
              <div
                key={id}
                ref={el => { seatRefs.current[id] = el }}
                data-testid="auction-seat"
                className={`relative w-[104px] rounded-t-2xl rounded-b-md border px-1 pt-2 pb-1 text-center transition-all ${
                  winning ? 'border-bfa-gold-500 bg-bfa-gold-500/20 shadow-[0_0_22px_rgba(245,197,24,0.45)]'
                  : turn ? 'border-bfa-cream/60 bg-white/10'
                  : 'border-white/10 bg-white/5'
                } ${out ? 'opacity-35 grayscale' : ''}`}
              >
                {winning && (
                  <span className="auction-anim absolute -top-5 left-1/2 -translate-x-1/2 text-lg" style={{ animation: 'auction-point 0.8s ease-in-out infinite' }}>👇</span>
                )}
                {floor.bids[id] !== undefined && !out && (
                  <span
                    key={floor.bids[id]}
                    className="auction-anim absolute -top-2 -right-2 rounded-lg bg-bfa-cream text-[#3a2208] text-[10px] font-black px-1.5 py-0.5 shadow"
                    style={{ animation: 'auction-pop 0.35s ease-out' }}
                  >
                    ƒ{floor.bids[id]}
                  </span>
                )}
                <div className="flex justify-center"><TokenIcon id={p.tokenId} size={44} /></div>
                <p className="text-bfa-cream text-[11px] font-bold truncate">{p.name}</p>
                <p className="text-bfa-cream/50 text-[9px] font-mono">tiene ƒ{p.balance}</p>
                <p className="text-[9px] font-mono h-3 text-bfa-gold-500">
                  {out ? '✋ se retiró' : turn ? '💭 decidiendo' : winning ? 'va ganando' : ''}
                </p>
                {/* Silla */}
                <div className="mx-auto mt-0.5 h-1.5 w-16 rounded-full bg-[#7a4a1d]" />
              </div>
            )
          })}
        </div>

        {/* Medidor de ofertas */}
        <div className="rounded-xl bg-black/30 px-3 py-2 flex flex-col gap-1">
          <p className="text-bfa-cream/50 text-[10px] font-mono tracking-widest">¿QUIÉN DA MÁS?</p>
          {ranking.map(id => (
            <div key={id} className="flex items-center gap-2 text-[10px]">
              <span className="w-16 truncate text-bfa-cream/80">{player(id)?.name}</span>
              <div className="flex-1 h-2.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="auction-anim h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${((floor.bids[id] ?? 0) / top) * 100}%`,
                    background: floor.leader === id ? '#F5C518' : '#8a7a55',
                  }}
                />
              </div>
              <span className="w-12 text-right font-mono text-bfa-gold-500">{floor.bids[id] ? `ƒ${floor.bids[id]}` : '—'}</span>
            </div>
          ))}
        </div>

        {space && (
          <div className="self-center mt-1"><ContractCard space={space} width={200} /></div>
        )}

        {/* Controles */}
        <div className="mt-auto pt-2 sticky bottom-0 bg-[#160c04]/95 -mx-3 px-3 pb-1">
          {myTurn && bidder ? (
            <div className="flex flex-col gap-2">
              <AuctionCoach />
              <p className="text-center text-bfa-cream/70 text-xs">{bidder.name}, ¿cuánto ofrecés? (tenés ƒ{bidder.balance})</p>
              <div className="grid grid-cols-4 gap-2">
                {RAISES.map(r => {
                  const bid = floor.amount + r
                  return (
                    <button key={r} onClick={() => placeBid(bid)} disabled={bid > bidder.balance} className="btn-gold !px-1 py-2 text-sm disabled:opacity-30">
                      ƒ{bid}
                    </button>
                  )
                })}
              </div>
              <form className="flex gap-2" onSubmit={e => { e.preventDefault(); if (typedOk) placeBid(typed) }}>
                <input
                  type="number" inputMode="numeric" min={minBid} max={bidder.balance}
                  value={custom} onChange={e => setCustom(e.target.value)}
                  aria-label="Otro monto" placeholder={`Otro monto (desde ƒ${minBid})`}
                  className="flex-1 min-w-0 bg-white/10 border border-white/20 rounded-lg px-3 py-2 text-bfa-cream text-sm font-mono outline-none focus:border-bfa-gold-500"
                />
                <button type="submit" disabled={!typedOk} className="btn-gold px-4 py-2 text-sm disabled:opacity-30">Ofrecer</button>
              </form>
              <button onClick={passAuction} className="btn-secondary w-full py-2 text-sm">✋ Paso</button>
            </div>
          ) : (
            <p className="text-center text-bfa-cream/50 text-xs font-mono animate-pulse py-3">
              Esperando a {bidder?.name ?? '…'}
            </p>
          )}
        </div>
      </div>
    </Shell>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="fixed inset-0 z-[79] overflow-y-auto"
      style={{ background: 'radial-gradient(ellipse at 50% 0%, #5a3616 0%, #241407 55%, #0d0803 100%)' }}
    >
      <style>{KEYFRAMES}</style>
      <div className="mx-auto w-full max-w-lg min-h-full flex flex-col">{children}</div>
    </div>
  )
}
