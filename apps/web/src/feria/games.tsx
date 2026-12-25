// Los juegos de la feria. Cada uno es un componente que recibe una semilla y avisa si se ganó.
// Para agregar otro: escribirlo aquí y sumarlo a GAMES. El reloj, los focos y el repaso son de la feria.

import { useCallback, useEffect, useRef, useState, type FC } from 'react'
import { motion } from 'framer-motion'
import type { ModuleId } from '../lib/aprende'
import { sfx } from '../lib/sfx'
import {
  ants, calls, expenses, falling, loans, loanTotal, risks, COINS_NEEDED, SHIELDS, TEMPTATIONS, type Shield,
} from './data'

export interface PlayProps {
  seed: number
  level: number
  /** `detail` explica ese caso concreto; la enseñanza general es `lesson`. */
  finish: (won: boolean, detail?: string) => void
}

export interface FeriaGame {
  id: string
  module: ModuleId
  /** La orden, en una palabra. */
  verb: string
  hint: string
  seconds: number
  lesson: string
  /** Se gana si se acaba el tiempo (juegos de aguantar). */
  waitWins?: boolean
  Play: FC<PlayProps>
}

function useArrows(onLeft: () => void, onRight: () => void) {
  const handlers = useRef({ onLeft, onRight })
  handlers.current = { onLeft, onRight }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') handlers.current.onLeft()
      if (e.key === 'ArrowRight') handlers.current.onRight()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}

/** Vista desde arriba: tocar solo las hormigas que se llevan el dinero. */
const Hormigas: FC<PlayProps> = ({ seed, level, finish }) => {
  const [line] = useState(() => ants(seed, level))
  const [gone, setGone] = useState<readonly number[]>([])
  function tap(i: number) {
    const ant = line[i]!
    if (!ant.leak) return finish(false, `“${ant.name}” sí hacía falta: es una necesidad.`)
    sfx.click()
    const next = [...gone, i]
    setGone(next)
    if (line.every((a, j) => !a.leak || next.includes(j))) finish(true)
  }
  return (
    <div className="relative h-full overflow-hidden rounded-2xl bg-[repeating-linear-gradient(45deg,#F7E3C5_0_22px,#F2D7AE_22px_44px)]">
      {line.map((ant, i) => !gone.includes(i) && (
        <button
          key={i} type="button" data-testid="feria-hormiga" data-leak={ant.leak} aria-label={`Hormiga con ${ant.name}`}
          onClick={() => tap(i)}
          className="feria-camina absolute flex items-center justify-center w-24 h-14 text-3xl"
          style={{ top: `${3 + i * (92 / line.length)}%`, animationDuration: `${5 + (i % 3)}s`, animationDelay: `${-i * 1.3}s` }}
        >
          <span aria-hidden>{ant.icon}</span><span aria-hidden className="text-2xl">🐜</span>
        </button>
      ))}
    </div>
  )
}

/** De frente: aguantar sin tocar mientras el anuncio insiste. */
const Esperar: FC<PlayProps> = ({ seed, finish }) => {
  const ad = TEMPTATIONS[seed % TEMPTATIONS.length]!
  return (
    <div className="h-full rounded-2xl bg-[#C0392B] text-white flex flex-col items-center justify-center gap-3 text-center p-4">
      <span className="text-7xl motion-safe:animate-bounce" aria-hidden>{ad.icon}</span>
      <p className="font-display font-bold text-3xl leading-tight">{ad.text}</p>
      <p className="text-sm">{ad.small}</p>
      <button
        type="button" data-testid="feria-comprar"
        onClick={() => finish(false, 'La oferta apura para que no pensés.')}
        className="mt-2 rounded-full bg-[#F5C518] px-10 py-4 text-xl font-bold text-[#1A2E1A] motion-safe:animate-pulse"
      >
        ¡COMPRAR YA!
      </button>
    </div>
  )
}

const FALL_MS = 1700

/** Dibujada: el emoji de moneda no existe en Windows 10. */
const Coin = () => (
  <span className="grid h-11 w-11 place-items-center rounded-full border-4 border-[#B8860B] bg-[#F5C518] text-xl font-bold text-[#7A5A00]">$</span>
)

/** De lado: mover la alcancía para que caigan las monedas y no los antojos. */
const Alcancia: FC<PlayProps> = ({ seed, level, finish }) => {
  const [col, setCol] = useState(1)
  const [coins, setCoins] = useState(0)
  const [items, setItems] = useState<Array<{ i: number }>>([])
  const colRef = useRef(col)
  colRef.current = col
  const move = (to: number) => setCol(Math.max(0, Math.min(2, to)))
  useArrows(() => move(col - 1), () => move(col + 1))

  useEffect(() => {
    const timers = new Set<number>()
    let i = 0
    setItems([])
    const drop = () => {
      const id = i++
      setItems(list => [...list, { i: id }])
      timers.add(window.setTimeout(() => {
        const item = falling(seed, id)
        setItems(list => list.filter(x => x.i !== id))
        if (item.col !== colRef.current) return
        if (item.coin) sfx.step(); else sfx.rent()
        setCoins(n => item.coin ? n + 1 : Math.max(0, n - 1))
      }, FALL_MS))
    }
    drop()
    const loop = window.setInterval(drop, Math.max(600, 900 - level * 50))
    return () => { window.clearInterval(loop); timers.forEach(t => window.clearTimeout(t)) }
  }, [seed, level])

  useEffect(() => { if (coins >= COINS_NEEDED) finish(true) }, [coins, finish])

  return (
    <div className="relative h-full overflow-hidden rounded-2xl bg-gradient-to-b from-[#BFE3F2] to-[#F7E3C5]">
      {items.map(({ i }) => {
        const item = falling(seed, i)
        return (
          <span
            key={i} aria-hidden className="feria-cae absolute text-4xl -translate-x-1/2"
            style={{ left: `${item.col * 33.3 + 16.6}%`, animationDuration: `${FALL_MS}ms` }}
          >{item.icon ?? <Coin />}</span>
        )
      })}
      <span
        aria-hidden className="absolute bottom-1 text-6xl -translate-x-1/2 transition-[left] duration-150"
        style={{ left: `${col * 33.3 + 16.6}%` }}
      >🐷</span>
      <div className="absolute inset-0 grid grid-cols-3">
        {['izquierda', 'centro', 'derecha'].map((name, c) => (
          <button key={name} type="button" aria-label={`Alcancía a la ${name}`} onPointerDown={() => move(c)} onClick={() => move(c)} />
        ))}
      </div>
      <p className="absolute top-2 left-1/2 -translate-x-1/2 rounded-full bg-[#1A2E1A]/80 px-3 py-1 text-sm font-bold text-white pointer-events-none">
        {coins} de {COINS_NEEDED} monedas
      </p>
    </div>
  )
}

/** En el mostrador: elegir la oferta que cuesta menos en total. */
const Cuotas: FC<PlayProps> = ({ seed, finish }) => {
  const [offers] = useState(() => loans(seed))
  const best = Math.min(...offers.map(loanTotal))
  const detail = offers.map(o => `${o.months} × $${o.fee} = $${loanTotal(o)}`).join('. ') + '.'
  return (
    <div className="h-full flex flex-col justify-center gap-4">
      <p className="text-center text-lg text-[#1A2E1A]">Mismo préstamo. ¿Cuál cuesta menos <strong>en total</strong>?</p>
      {offers.map(o => (
        <button
          key={o.months} type="button" data-testid="feria-oferta" data-best={loanTotal(o) === best}
          onClick={() => finish(loanTotal(o) === best, detail)}
          className="rounded-2xl border-4 border-[#A93226] bg-white px-4 py-5 text-[#1A2E1A] active:scale-95 transition-transform"
        >
          <span className="block text-4xl font-bold">${o.fee}</span>
          <span className="text-base">cada mes, durante <strong>{o.months} meses</strong></span>
        </button>
      ))}
    </div>
  )
}

/** Bajo la tormenta: cada golpe necesita su protección. */
const Escudos: FC<PlayProps> = ({ seed, finish }) => {
  const [hits] = useState(() => risks(seed))
  const [n, setN] = useState(0)
  const hit = hits[Math.min(n, hits.length - 1)]!
  function cover(shield: Shield) {
    if (shield !== hit.shield) return finish(false, `${hit.text}: ahí ayuda más ${SHIELDS[hit.shield].name.toLowerCase()}.`)
    if (n + 1 >= hits.length) return finish(true)
    sfx.click()
    setN(n + 1)
  }
  return (
    <div className="h-full flex flex-col gap-3">
      <div className="flex-1 rounded-2xl bg-[#33475B] text-white flex flex-col items-center justify-center text-center p-3">
        <span key={n} className="text-7xl motion-safe:animate-bounce-in" aria-hidden>{hit.icon}</span>
        <p role="status" className="mt-2 text-lg font-bold leading-snug">{hit.text}</p>
        <p className="text-xs text-white/70">{n + 1} de {hits.length}</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {(Object.keys(SHIELDS) as Shield[]).map(id => (
          <button
            key={id} type="button" data-testid="feria-escudo" data-right={id === hit.shield} onClick={() => cover(id)}
            className="rounded-2xl border-4 border-[#0B6E99] bg-white px-2 py-3 text-sm font-bold leading-tight text-[#1A2E1A] active:scale-95 transition-transform"
          >
            <span className="block text-3xl" aria-hidden>{SHIELDS[id].icon}</span>{SHIELDS[id].name}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Deslizar cada gasto a su caja: la casa a la izquierda, el negocio a la derecha. */
const DosCajas: FC<PlayProps> = ({ seed, finish }) => {
  const [list] = useState(() => expenses(seed))
  const [n, setN] = useState(0)
  const item = list[Math.min(n, list.length - 1)]!
  function send(business: boolean) {
    if (business !== item.business) return finish(false, `“${item.text}” es gasto ${item.business ? 'del negocio' : 'de la casa'}.`)
    if (n + 1 >= list.length) return finish(true)
    sfx.click()
    setN(n + 1)
  }
  useArrows(() => send(false), () => send(true))
  return (
    <div className="h-full flex flex-col gap-3">
      <div className="flex-1 flex items-center justify-center">
        <motion.div
          key={n} drag="x" dragSnapToOrigin initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
          onDragEnd={(_, info) => { if (Math.abs(info.offset.x) > 70) send(info.offset.x > 0) }}
          className="w-56 cursor-grab touch-none select-none rounded-2xl bg-white p-5 text-center shadow-xl"
          data-testid="feria-gasto" data-business={item.business}
        >
          <span className="text-6xl" aria-hidden>{item.icon}</span>
          <p role="status" className="mt-2 text-lg font-bold leading-snug text-[#1A2E1A]">{item.text}</p>
          <p className="text-xs text-[#1A2E1A]/60">{n + 1} de {list.length}</p>
        </motion.div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={() => send(false)} className="rounded-2xl bg-[#B8700B] py-4 text-lg font-bold text-white active:scale-95 transition-transform">← 🏠 Casa</button>
        <button type="button" onClick={() => send(true)} className="rounded-2xl bg-[#7A2E7A] py-4 text-lg font-bold text-white active:scale-95 transition-transform">🏪 Negocio →</button>
      </div>
    </div>
  )
}

/** Con el teléfono en la mano: colgarle a quien pide claves o dinero. */
const Llamadas: FC<PlayProps> = ({ seed, level, finish }) => {
  const [list] = useState(() => calls(seed, level))
  const [n, setN] = useState(0)
  const call = list[Math.min(n, list.length - 1)]!
  function answer(hangUp: boolean) {
    if (hangUp !== call.fake) return finish(false, call.why)
    if (n + 1 >= list.length) return finish(true, call.why)
    sfx.click()
    setN(n + 1)
  }
  return (
    <div className="mx-auto h-full w-64 rounded-[2rem] border-[10px] border-[#1A2E1A] bg-[#0F1B14] text-white flex flex-col justify-between p-4 text-center">
      <div className="pt-3">
        <span key={n} className="inline-block text-5xl motion-safe:animate-bounce-in" aria-hidden>📞</span>
        <p className="mt-1 text-sm text-white/70">{call.from}</p>
      </div>
      <p role="status" className="rounded-2xl bg-white/10 px-3 py-4 text-lg leading-snug">{call.text}</p>
      <div className="flex justify-between pb-1">
        <button type="button" data-testid="feria-colgar" data-right={call.fake} onClick={() => answer(true)} className="flex flex-col items-center gap-1 text-sm">
          <span className="grid h-16 w-16 place-items-center rounded-full bg-[#C0392B] text-2xl" aria-hidden>✖</span>Colgar
        </button>
        <button type="button" data-testid="feria-seguir" data-right={!call.fake} onClick={() => answer(false)} className="flex flex-col items-center gap-1 text-sm">
          <span className="grid h-16 w-16 place-items-center rounded-full bg-[#2E8B4A] text-2xl" aria-hidden>✔</span>Está bien
        </button>
      </div>
    </div>
  )
}

export const GAMES: readonly FeriaGame[] = [
  { id: 'hormigas', module: 1, verb: '¡Aplastá!', hint: 'Solo las hormigas de los gastos hormiga', seconds: 10, Play: Hormigas,
    lesson: 'Los gastos pequeños de todos los días, sumados, se llevan mucho.' },
  { id: 'esperar', module: 1, verb: '¡Aguantá!', hint: 'No toqués nada', seconds: 6, waitWins: true, Play: Esperar,
    lesson: 'Si no es urgente, esperá 24 horas antes de comprar.' },
  { id: 'alcancia', module: 2, verb: '¡Guardá!', hint: 'Atrapá monedas, esquivá antojos', seconds: 14, Play: Alcancia,
    lesson: 'Ahorrar es apartar primero, no guardar lo que sobre.' },
  { id: 'cuotas', module: 3, verb: '¡Compará!', hint: 'Cuota por meses', seconds: 14, Play: Cuotas,
    lesson: 'Multiplicá la cuota por los meses: eso es lo que vas a pagar.' },
  { id: 'escudos', module: 4, verb: '¡Cubrite!', hint: 'Cada golpe con su protección', seconds: 14, Play: Escudos,
    lesson: 'Los golpes pequeños se cubren con ahorro; los grandes, con seguro.' },
  { id: 'cajas', module: 5, verb: '¡Separá!', hint: 'Casa a la izquierda, negocio a la derecha', seconds: 12, Play: DosCajas,
    lesson: 'Con el dinero separado sabés si el negocio gana de verdad.' },
  { id: 'llamadas', module: 6, verb: '¡Colgá!', hint: 'Si piden clave, datos o dinero', seconds: 14, Play: Llamadas,
    lesson: 'Nadie serio te pide la clave ni un pago por adelantado.' },
]

/** Un `finish` que solo cuenta la primera vez. */
export function useOnce(callback: (won: boolean, detail?: string) => void, key: unknown) {
  const done = useRef(false)
  const latest = useRef(callback)
  latest.current = callback
  useEffect(() => { done.current = false }, [key])
  return useCallback((won: boolean, detail?: string) => {
    if (done.current) return
    done.current = true
    latest.current(won, detail)
  }, [])
}
