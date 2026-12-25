// La Feria de Don Fomento: juegos de pocos segundos, uno por puesto. Cada acierto enciende un foco y
// cada respuesta deja una enseñanza. Nadie pierde la vuelta: se juegan todos los puestos.
// MUESTRA para revisar con el BFA (ver docs/EDUCACION_FINANCIERA.md, fase 4).

import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { DonFomentoSVG } from '../components/ui/MascotOverlay'
import { GAMES, useOnce } from '../feria/games'
import { secondsAt } from '../feria/data'
import { moduleAnchor, moduleById } from '../lib/aprende'
import { seededShuffle } from '../lib/daily-challenge'
import { sfx } from '../lib/sfx'

const CALM_KEY = 'agropoly:feria-calma'
const NOTICE_MS = 2000

const STYLES = `
@keyframes feria-camina { from { left: -4% } to { left: 74% } }
@keyframes feria-cae { from { top: -12% } to { top: 84% } }
@keyframes feria-reloj { from { transform: scaleX(1) } to { transform: scaleX(0) } }
.feria-camina { animation: feria-camina 6s ease-in-out infinite alternate }
.feria-cae { animation: feria-cae linear forwards }
@media (prefers-reduced-motion: reduce) { .feria-camina { animation-play-state: paused } }
`

const newSeed = () => Math.floor(Math.random() * 2 ** 31)

function readCalm(): boolean {
  try { return localStorage.getItem(CALM_KEY) === '1' } catch { return false }
}

/** Los focos de la feria son el marcador: uno por juego. */
function Lights({ results, total }: { results: readonly boolean[]; total: number }) {
  const lit = results.filter(Boolean).length
  return (
    <div role="img" aria-label={`${lit} de ${total} focos encendidos`} className="relative flex justify-around px-4 pt-3">
      <div aria-hidden className="absolute left-0 right-0 top-0 h-4 rounded-[50%] border-b-2 border-[#5B6B5E]" />
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i} aria-hidden
          className={`h-5 w-4 rounded-b-full rounded-t-sm transition-all duration-500 ${results[i] ? 'bg-[#F5C518] shadow-[0_0_18px_6px_rgba(245,197,24,0.55)]' : i < results.length ? 'bg-[#4A3B2A]' : 'bg-[#2B3B30]'}`}
        />
      ))}
    </div>
  )
}

export function Component() {
  const [params] = useSearchParams()
  const stand = Number(params.get('puesto')) || null
  const [calm, setCalm] = useState(readCalm)
  const [level, setLevel] = useState(1)
  const [seed, setSeed] = useState(newSeed)
  const [index, setIndex] = useState(0)
  const [results, setResults] = useState<readonly boolean[]>([])
  const [detail, setDetail] = useState<string | undefined>()
  const [phase, setPhase] = useState<'portada' | 'aviso' | 'juego' | 'respuesta' | 'final'>('portada')

  const deck = useMemo(() => {
    const own = GAMES.filter(g => g.module === stand)
    return seededShuffle(own.length > 0 ? own : GAMES, seed)
  }, [seed, stand])
  const game = deck[Math.min(index, deck.length - 1)]!
  const mod = moduleById(game.module)
  const gameSeed = seed + index * 101
  const seconds = secondsAt(game.seconds, level)
  const timed = !calm || !!game.waitWins

  const finish = useOnce((won, why) => {
    if (won) sfx.buy(); else sfx.jail()
    setResults(r => [...r, won])
    setDetail(why)
    setPhase('respuesta')
  }, gameSeed)

  function start(nextLevel: number) {
    sfx.click()
    setLevel(nextLevel); setSeed(newSeed()); setIndex(0); setResults([]); setPhase('aviso')
  }
  function next() {
    if (index + 1 >= deck.length) { sfx.win(); setPhase('final'); return }
    setIndex(index + 1); setPhase('aviso')
  }
  function toggleCalm() {
    setCalm(!calm)
    try { localStorage.setItem(CALM_KEY, calm ? '0' : '1') } catch { /* sin almacenamiento: vale solo ahora */ }
  }

  useEffect(() => {
    if (phase !== 'aviso') return
    const t = window.setTimeout(() => setPhase('juego'), calm ? NOTICE_MS * 2 : NOTICE_MS)
    return () => window.clearTimeout(t)
  }, [phase, calm])

  useEffect(() => {
    if (phase !== 'juego' || !timed) return
    const t = window.setTimeout(() => finish(!!game.waitWins, game.waitWins ? undefined : 'Se acabó el tiempo.'), seconds * 1000)
    return () => window.clearTimeout(t)
  }, [phase, timed, seconds, game, finish])

  const won = results[results.length - 1]
  const missed = [...new Set(deck.filter((_, i) => results[i] === false).map(g => g.module))].sort()
  const lit = results.filter(Boolean).length

  return (
    <main className="min-h-screen bg-gradient-to-b from-[#0B1626] via-[#12281F] to-[#0D2B14] text-bfa-cream">
      <style>{STYLES}</style>
      <div className="mx-auto flex min-h-screen max-w-md flex-col gap-3 p-3">
        <div className="flex items-center justify-between">
          <Link to="/aprende" className="rounded-full border border-white/20 px-4 py-2 text-xs">← Aprende</Link>
          {phase !== 'portada' && <span className="text-xs text-bfa-cream/60">Vuelta {level}{calm ? ' · con calma' : ''}</span>}
        </div>
        {phase !== 'portada' && <Lights results={results} total={deck.length} />}

        <section className="flex flex-1 flex-col overflow-hidden rounded-3xl bg-bfa-cream text-[#1A2E1A] shadow-2xl" data-testid="feria" data-phase={phase} data-game={game.id}>
          {/* Toldo del puesto */}
          <div
            aria-hidden className="h-9 shrink-0"
            style={{
              background: `repeating-linear-gradient(90deg, ${phase === 'portada' || phase === 'final' ? '#1B6B2F' : mod.color} 0 32px, #FFFFFF 32px 64px)`,
              maskImage: 'radial-gradient(circle at 16px 20px, #000 16px, transparent 16.5px), linear-gradient(#000 0 0)',
              maskSize: '32px 100%, 100% 20px', maskRepeat: 'repeat-x, no-repeat',
            }}
          />

          {phase === 'portada' && (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 p-5 text-center">
              <DonFomentoSVG mood="excited" />
              <h1 className="font-display text-3xl font-bold leading-tight text-[#1B6B2F]">
                {stand ? moduleById(game.module).name : 'La Feria de Don Fomento'}
              </h1>
              <p className="text-base leading-snug">
                {deck.length === 1 ? 'Un juego de pocos segundos.' : `${deck.length} juegos de pocos segundos.`} Cada acierto enciende un foco y cada uno deja algo para la vida real.
              </p>
              <button type="button" data-testid="feria-empezar" onClick={() => start(1)} className="btn-gold w-full text-lg">🎪 ¡A la feria!</button>
              <button
                type="button" role="switch" aria-checked={calm} onClick={toggleCalm}
                className="w-full rounded-full border-2 border-[#1B6B2F] px-4 py-3 text-sm font-bold text-[#1B6B2F]"
              >
                {calm ? '🐢 Con calma, sin reloj' : '⏱️ Con reloj'} <span className="font-normal">(tocá para cambiar)</span>
              </button>
            </div>
          )}

          {phase === 'aviso' && (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-5 text-center" role="status">
              <p className="text-sm">{mod.icon} {mod.name}</p>
              <p className="font-display text-6xl font-bold motion-safe:animate-bounce-in" style={{ color: mod.color }}>{game.verb}</p>
              <p className="text-xl leading-snug">{game.hint}</p>
            </div>
          )}

          {phase === 'juego' && (
            <>
              <div className="mx-4 mt-1 h-2 shrink-0 overflow-hidden rounded-full bg-black/10" aria-hidden>
                {timed && <div className="h-full origin-left" style={{ background: mod.color, animation: `feria-reloj ${seconds}s linear forwards` }} />}
              </div>
              {/* El hijo absoluto le da a cada juego una altura cierta: con flex solo, h-full no funciona */}
              <div className="relative min-h-[26rem] flex-1 select-none" data-testid="feria-cancha">
                <div className="absolute inset-0 p-4"><game.Play key={gameSeed} seed={gameSeed} level={level} finish={finish} /></div>
              </div>
            </>
          )}

          {phase === 'respuesta' && (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 p-5 text-center">
              <span className="text-7xl motion-safe:animate-bounce-in" aria-hidden>{won ? '💡' : '🌱'}</span>
              <p role="status" className="font-display text-3xl font-bold" style={{ color: won ? '#1B6B2F' : '#A93226' }}>
                {won ? '¡Foco encendido!' : 'Esta vez no'}
              </p>
              {detail && <p className="text-base leading-snug">{detail}</p>}
              <p className="rounded-2xl bg-[#1B6B2F]/10 px-4 py-3 text-lg font-bold leading-snug">{game.lesson}</p>
              <button type="button" data-testid="feria-seguir-puesto" onClick={next} className="btn-gold w-full text-lg" autoFocus>
                {index + 1 >= deck.length ? 'Ver la feria' : 'Siguiente puesto →'}
              </button>
            </div>
          )}

          {phase === 'final' && (
            <div className="flex flex-1 flex-col justify-center gap-4 p-5" data-testid="feria-final">
              <h2 className="text-center font-display text-3xl font-bold leading-tight text-[#1B6B2F]">
                {lit === deck.length ? '¡Toda la feria encendida!' : `Encendiste ${lit} de ${deck.length} focos`}
              </h2>
              <ul className="flex flex-col gap-1.5">
                {deck.map((g, i) => (
                  <li key={g.id} className="flex gap-2 text-sm leading-snug"><span aria-hidden>{results[i] ? '💡' : '🌱'}</span>{g.lesson}</li>
                ))}
              </ul>
              {missed.length > 0 && (
                <div className="flex flex-col gap-1 text-sm">
                  <p className="font-bold">Para repasar:</p>
                  {missed.map(id => (
                    <Link key={id} to={`/aprende#${moduleAnchor(id)}`} className="font-bold text-[#1B6B2F] underline">
                      {moduleById(id).icon} {moduleById(id).name}
                    </Link>
                  ))}
                </div>
              )}
              <button type="button" onClick={() => start(level + 1)} className="btn-gold w-full">{calm ? 'Otra vuelta' : 'Otra vuelta, más rápida'}</button>
              <Link to="/aprende" className="text-center text-sm font-bold text-[#1B6B2F] underline">Volver a Aprende</Link>
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
