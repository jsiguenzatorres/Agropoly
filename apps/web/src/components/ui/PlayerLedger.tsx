// Ficha de detalle en la pantalla final: cómo llegó cada jugador a su patrimonio.

import { useState } from 'react'
import { HOTEL_LEVEL, type BoardSpace, type Player } from '@agropoly/game-engine'
import { playerLedger } from '../../lib/ledger'
import { TokenIcon } from './TokenIcon'

const money = (n: number) => `ƒ${n.toLocaleString('en-US')}`

export function PlayerLedger({ player, board, place, isWinner }: {
  player: Player; board: BoardSpace[]; place: number; isWinner: boolean
}) {
  const [open, setOpen] = useState(isWinner)
  const l = playerLedger(player, board)
  const medal = ['🥇', '🥈', '🥉'][place - 1] ?? `${place}º`

  return (
    <div
      data-testid="player-ledger"
      className={`rounded-xl border px-3 py-2 ${isWinner ? 'border-bfa-gold-500/60 bg-bfa-gold-500/10' : 'border-white/10 bg-white/5'}`}
    >
      <div className="flex items-center gap-2">
        <span className="text-lg w-7 text-center">{medal}</span>
        <TokenIcon id={player.tokenId} size={28} mood={isWinner ? 'party' : 'sad'} />
        <p className="flex-1 min-w-0 truncate font-bold text-sm text-bfa-gold-500">
          {player.name}{player.bankrupt && <span className="text-bfa-cream/50 font-normal"> · quebrado</span>}
        </p>
        <span className="font-mono font-bold text-bfa-cream">{money(l.total)}</span>
      </div>

      <dl className="mt-1.5 text-[11px] font-mono text-bfa-cream/80">
        <Line label="💵 Dinero Fomento" value={money(l.cash)} />
        <Line label={`📄 Contratos (${l.items.length})`} value={money(l.contracts)} />
        <Line label="🏠 Mejoras" value={money(l.improvements)} />
        <Line label="Patrimonio final" value={money(l.total)} total />
      </dl>

      {l.items.length > 0 && (
        <>
          <button onClick={() => setOpen(v => !v)} aria-expanded={open} className="mt-1 text-[11px] text-bfa-green-300 underline">
            {open ? 'Ocultar propiedades' : 'Ver propiedades'}
          </button>
          {open && (
            <ul className="mt-1 text-[11px] text-bfa-cream/70">
              {l.items.map(i => (
                <li key={i.spaceId} className="flex justify-between gap-2 py-0.5 border-t border-white/5">
                  <span className="truncate">
                    {i.name}
                    {i.mortgaged && ' · hipotecada'}
                    {i.level >= HOTEL_LEVEL ? ' · Centro BFA' : i.level > 0 ? ` · ${i.level} mejora${i.level > 1 ? 's' : ''}` : ''}
                  </span>
                  <span className="font-mono whitespace-nowrap">{money(i.contract + i.improvements)}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

function Line({ label, value, total }: { label: string; value: string; total?: boolean }) {
  return (
    <div className={`flex justify-between ${total ? 'border-t border-bfa-gold-500/40 mt-0.5 pt-0.5 text-bfa-gold-500 font-bold' : ''}`}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}
