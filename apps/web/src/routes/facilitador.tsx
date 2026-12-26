// Hoja del facilitador: una página para imprimir y llevar al grupo. No necesita Internet.
// PENDIENTE: revisión del contenido por el BFA (ver docs/EDUCACION_FINANCIERA.md).

import { Link } from 'react-router-dom'
import { HABITS, HABIT_IDS } from '../lib/habits'
import { RIGHTS_LINE } from '../lib/rights'

const PLAN: Array<{ minutes: number; title: string; steps: string[] }> = [
  {
    minutes: 10, title: 'Preguntas',
    steps: [
      'Contá para qué es el juego: practicar decisiones con dinero que no es de verdad.',
      'Cada persona responde las cinco preguntas del inicio. No es un examen y no se guarda el nombre.',
      'No digás las respuestas todavía: se repiten al final.',
    ],
  },
  {
    minutes: 30, title: 'Partida',
    steps: [
      'Modo Educativo encendido y límite de turnos en el lobby, para que todos terminen a tiempo.',
      'En grupo: una sala en línea de 2 a 6 personas, o dos personas por equipo para que conversen cada compra.',
      'Dejá que se equivoquen. Quedarse sin dinero en el juego es lo que más enseña.',
    ],
  },
  {
    minutes: 15, title: 'Conversación',
    steps: [
      'Cada quien lee en voz alta una de sus tres decisiones del cierre.',
      'Hacé las tres preguntas de abajo. Escuchá más de lo que explicás.',
      'Terminen con el compromiso y las cinco preguntas otra vez.',
    ],
  },
]

const QUESTIONS = [
  '¿Qué decisión cambiarías si jugaras otra vez?',
  '¿Te ha pasado algo parecido en tu casa? (Quien no quiera contar, no cuenta.)',
  '¿Qué vas a hacer distinto esta semana?',
]

const CARE = [
  'No preguntés cuánto gana o cuánto debe nadie.',
  'No prometás tasas, montos ni productos: eso se consulta en la agencia BFA.',
  'Ganar la partida no es lo mismo que decidir bien: felicitá también a quien ahorró y perdió.',
  'Un mes después, si volvés a ver al grupo, preguntá: ¿cumpliste tu compromiso?',
]

export function Component() {
  return (
    <main className="min-h-screen bg-bfa-dark print:bg-white p-4 sm:p-8 print:p-0">
      <div className="mx-auto max-w-3xl rounded-2xl bg-white text-[#1A2E1A] p-6 sm:p-10 print:p-0 flex flex-col gap-5 print:gap-3 text-sm print:text-[12px] leading-snug">
        <div className="flex flex-wrap gap-2 print:hidden">
          <Link to="/lobby" className="rounded-full border border-[#1B6B2F] px-4 py-2 text-xs font-bold text-[#1B6B2F]">← Volver</Link>
          <button type="button" onClick={() => window.print()} className="rounded-full bg-[#1B6B2F] px-4 py-2 text-xs font-bold text-white">
            🖨️ Imprimir
          </button>
        </div>

        <header className="flex items-center justify-between gap-4 border-b-2 border-[#1B6B2F] pb-3">
          <div>
            <h1 className="font-display font-bold text-2xl text-[#1B6B2F]">Hoja del facilitador</h1>
            <p>AGROPOLY BFA · una sesión de 55 minutos</p>
          </div>
          {/* El logo tiene letras blancas: necesita fondo, también al imprimir */}
          <span className="shrink-0 rounded-xl bg-[#1B6B2F] px-3 py-2" style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}>
            <img src="/logo-bfa.png" alt="Banco de Fomento Agropecuario" className="h-10 w-auto" />
          </span>
        </header>

        <section className="grid gap-4 sm:grid-cols-3 print:grid-cols-3">
          {PLAN.map((p, i) => (
            <div key={p.title} className="rounded-xl border border-[#1B6B2F]/30 p-3">
              <h2 className="font-bold text-[#1B6B2F]">{i + 1}. {p.title} · {p.minutes} min</h2>
              <ul className="mt-1 list-disc pl-4 space-y-1">{p.steps.map(s => <li key={s}>{s}</li>)}</ul>
            </div>
          ))}
        </section>

        <section>
          <h2 className="font-bold text-[#1B6B2F]">Tres preguntas para conversar</h2>
          <ol className="mt-1 list-decimal pl-5 space-y-1 text-base print:text-sm">{QUESTIONS.map(q => <li key={q}>{q}</li>)}</ol>
        </section>

        <section>
          <h2 className="font-bold text-[#1B6B2F]">Los cinco hábitos</h2>
          <table className="mt-1 w-full border-collapse">
            <thead>
              <tr className="text-left">
                <th className="border-b border-[#1B6B2F]/40 py-1 pr-2">Hábito</th>
                <th className="border-b border-[#1B6B2F]/40 py-1 pr-2">Regla de oro</th>
                <th className="border-b border-[#1B6B2F]/40 py-1">Para esta semana</th>
              </tr>
            </thead>
            <tbody>
              {HABIT_IDS.map(id => (
                <tr key={id} className="align-top">
                  <td className="border-b border-black/10 py-1 pr-2 font-bold">{HABITS[id].icon} {HABITS[id].name}</td>
                  <td className="border-b border-black/10 py-1 pr-2">“{HABITS[id].rule}”</td>
                  <td className="border-b border-black/10 py-1">{HABITS[id].commitment}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section>
          <h2 className="font-bold text-[#1B6B2F]">Con cuidado</h2>
          <ul className="mt-1 list-disc pl-5 space-y-1">{CARE.map(c => <li key={c}>{c}</li>)}</ul>
        </section>

        <p className="text-xs text-black/60">Los montos y porcentajes del juego son inventados: no son condiciones del BFA. {RIGHTS_LINE}</p>
      </div>
    </main>
  )
}
