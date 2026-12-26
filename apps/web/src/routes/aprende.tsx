// Aprende Educación Financiera BFA: los seis módulos del programa del banco y la feria de juegos.
// Todo el texto va dentro del juego, para que sirva en la red interna sin Internet.

import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { MaicitaSVG } from '../components/ui/MascotOverlay'
import { MODULES, moduleAnchor } from '../lib/aprende'
import { RIGHTS_LINE } from '../lib/rights'

export function Component() {
  const { hash } = useLocation()
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' })
  }, [hash])

  return (
    <main className="min-h-screen bg-bfa-dark text-bfa-cream">
      <div className="mx-auto flex max-w-3xl flex-col gap-5 p-4 sm:p-8">
        <div className="flex items-center justify-between gap-3">
          <Link to="/" className="btn-secondary px-4 py-2 text-xs">← Menú</Link>
          <img src="/logo-bfa.png" alt="Banco de Fomento Agropecuario" className="h-9 w-auto" />
        </div>

        <header className="flex items-end gap-4">
          <div className="shrink-0" aria-hidden><MaicitaSVG mood="happy" /></div>
          <div className="pb-3">
            <h1 className="font-display text-2xl font-bold leading-tight text-bfa-gold-500 sm:text-4xl">Aprende Educación Financiera BFA</h1>
            <p className="mt-2 text-sm leading-snug text-bfa-cream/80 sm:text-base">Lo del Programa de Educación Financiera del banco, en palabras cortas. Leé un módulo y probalo jugando.</p>
          </div>
        </header>

        <Link to="/feria" data-testid="abrir-feria" className="flex items-center gap-4 rounded-3xl bg-bfa-gold-500 p-5 text-[#1A2E1A] transition-transform active:scale-95">
          <span className="text-5xl" aria-hidden>🎪</span>
          <span>
            <strong className="block font-display text-2xl leading-tight">La Feria de Don Fomento</strong>
            <span className="text-sm leading-snug">Juegos de pocos segundos sobre los seis módulos.</span>
          </span>
        </Link>

        <div className="flex flex-col gap-3">
          {MODULES.map(m => (
            <details
              key={m.id} id={moduleAnchor(m.id)} open={hash === `#${moduleAnchor(m.id)}` || undefined} data-testid="modulo"
              className="group scroll-mt-4 overflow-hidden rounded-2xl bg-bfa-cream text-[#1A2E1A]"
            >
              <summary className="flex cursor-pointer list-none items-center gap-3 border-l-8 p-4 [&::-webkit-details-marker]:hidden" style={{ borderColor: m.color }}>
                <span className="text-3xl" aria-hidden>{m.icon}</span>
                <span className="flex-1">
                  <span className="block text-xs" style={{ color: m.color }}>Módulo {m.id}</span>
                  <strong className="block font-display text-lg leading-tight">{m.name}</strong>
                </span>
                <span aria-hidden className="text-xl transition-transform group-open:rotate-180">⌄</span>
              </summary>
              <div className="flex flex-col gap-4 border-l-8 px-4 pb-5" style={{ borderColor: m.color }}>
                <p className="text-lg font-bold leading-snug">{m.idea}</p>
                <dl className="grid gap-3 sm:grid-cols-2">
                  {m.points.map(p => (
                    <div key={p.title}>
                      <dt className="text-sm font-bold" style={{ color: m.color }}>{p.title}</dt>
                      <dd className="text-sm leading-snug">{p.text}</dd>
                    </div>
                  ))}
                </dl>
                <p className="rounded-xl bg-[#F5C518]/25 px-3 py-2 text-sm leading-snug"><strong>Esta semana:</strong> {m.thisWeek}</p>
                <div className="flex flex-wrap items-center gap-3">
                  <Link to={`/feria?puesto=${m.id}`} className="rounded-full px-5 py-2.5 text-sm font-bold text-white" style={{ background: m.color }}>🎪 Jugar este puesto</Link>
                  <a href={m.url} target="_blank" rel="noopener noreferrer" className="text-sm underline">Ver el video del BFA (necesita Internet)</a>
                </div>
              </div>
            </details>
          ))}
        </div>

        <nav aria-label="Más para aprender" className="flex flex-wrap gap-2">
          <Link to="/reto" className="btn-secondary px-4 py-2 text-xs">🌽 Reto del Día</Link>
          <Link to="/historias" className="btn-secondary px-4 py-2 text-xs">🌾 Historias del Campo</Link>
          <Link to="/facilitador" className="btn-secondary px-4 py-2 text-xs">🖨️ Hoja del facilitador</Link>
        </nav>
        <p className="text-xs leading-snug text-bfa-cream/50">
          Resumen de los módulos publicados en bfa.gob.sv. Para cuentas, créditos, seguros y sus condiciones, consultá en tu agencia BFA.
          <span className="mt-1 block">{RIGHTS_LINE}</span>
        </p>
      </div>
    </main>
  )
}
