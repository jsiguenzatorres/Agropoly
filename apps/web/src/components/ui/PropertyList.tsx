import {
  canBuild, canMortgage, canUnmortgage, canSellBuilding,
  mortgageValue, unmortgageCost, sellBuildingValue, HOTEL_LEVEL,
} from '@agropoly/game-engine'
import type { GameState, Player } from '@agropoly/game-engine'

// Las propiedades de quien juega. En modo "raising" (tiene que juntar para una deuda) solo se
// puede vender mejoras e hipotecar; al final del turno, además, construir y deshipotecar.

interface Props {
  game: GameState
  player: Player
  title: string
  raising?: boolean
  onSell: (spaceId: number) => void
  onMortgage: (spaceId: number) => void
  onBuild?: (spaceId: number, level: number) => void
  onUnmortgage?: (spaceId: number) => void
}

export function PropertyList({ game, player, title, raising, onSell, onMortgage, onBuild, onUnmortgage }: Props) {
  const owned = player.properties
    .map(id => game.board[id])
    .filter(sp => sp && (sp.type === 'prop' || sp.type === 'station' || sp.type === 'utility'))
    .sort((a, b) => a.group - b.group || a.id - b.id)

  if (owned.length === 0) return null

  return (
    <div className="glass-card p-3 w-full flex flex-col gap-1.5 max-h-64 overflow-y-auto" data-testid="property-list">
      <p className="text-bfa-gold-500 font-display text-xs tracking-wider text-center">{title}</p>
      {owned.map(sp => {
        const lvl       = sp.buildings ?? 0
        const canAdd    = !raising && sp.type === 'prop' && canBuild(sp.id, player.id, game.board, game.players).canBuild
        const canSell   = sp.type === 'prop' && canSellBuilding(sp.id, player.id, game.board).canDo
        const canPledge = canMortgage(sp.id, player.id, game.board).canDo
        const canLift   = canUnmortgage(sp.id, player.id, game.board, game.players).canDo
        const stateIcon = sp.mortgaged ? '🔓' : (lvl >= HOTEL_LEVEL ? '🏨' : lvl > 0 ? '🏠'.repeat(lvl) : '·')

        return (
          <div
            key={sp.id}
            className={`flex flex-col gap-1 px-2 py-1.5 rounded-lg bg-white/5 border border-white/10 ${sp.mortgaged ? 'opacity-60' : ''}`}
          >
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-bfa-cream/80 truncate flex-1">{sp.name}</span>
              <span className="font-mono text-bfa-gold-500 w-14 text-center text-[10px]">{stateIcon}</span>
            </div>
            <div className="flex gap-1">
              {canAdd && onBuild && (
                <button
                  onClick={() => onBuild(sp.id, lvl)}
                  className="flex-1 px-2 py-1 rounded bg-bfa-green-500/20 hover:bg-bfa-green-500/30 text-bfa-green-300 text-[10px] font-mono"
                  title={`Construir por ƒ${sp.hcost}`}
                >
                  🔨 +ƒ{sp.hcost}
                </button>
              )}
              {canSell && (
                <button
                  onClick={() => onSell(sp.id)}
                  className="flex-1 px-2 py-1 rounded bg-white/5 hover:bg-white/10 text-bfa-cream/70 text-[10px] font-mono"
                  title={`Vender mejora por ƒ${sellBuildingValue(sp)}`}
                >
                  {raising ? `💸 Vender mejora +ƒ${sellBuildingValue(sp)}` : `💸 -ƒ${sellBuildingValue(sp)}`}
                </button>
              )}
              {canPledge && (
                <button
                  onClick={() => onMortgage(sp.id)}
                  className="flex-1 px-2 py-1 rounded bg-bfa-amber/15 hover:bg-bfa-amber/25 text-bfa-amber text-[10px] font-mono"
                  title={`Hipotecar por ƒ${mortgageValue(sp)}`}
                >
                  {raising ? `🏦 Hipotecar +ƒ${mortgageValue(sp)}` : `🏦 +ƒ${mortgageValue(sp)}`}
                </button>
              )}
              {sp.mortgaged && !raising && onUnmortgage && (
                <button
                  onClick={() => onUnmortgage(sp.id)}
                  disabled={!canLift}
                  className="flex-1 px-2 py-1 rounded bg-bfa-gold-500/15 hover:bg-bfa-gold-500/25 disabled:opacity-30 text-bfa-gold-500 text-[10px] font-mono"
                  title={`Deshipotecar por ƒ${unmortgageCost(sp)}`}
                >
                  ✅ -ƒ{unmortgageCost(sp)}
                </button>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
