// Cierre de la partida: "Tu finca en tres decisiones". Une lo que se decidió con lo que pasó después y
// termina en un compromiso para la vida real. Lo que se envía al panel va sin nombre.

import { useEffect, useMemo, useState } from 'react'
import { buildReport, LEVEL_LABEL, type Level } from '../../lib/farm-report'
import { CHECK_SIZE, PASS_SCORE, scoreOf, type CheckAnswers } from '../../lib/knowledge-check'
import { HABITS, HABIT_IDS } from '../../lib/habits'
import { moduleById } from '../../lib/aprende'
import { trackAnonymous } from '../../lib/analytics'
import { useActiveGame } from '../../store/GameModeContext'
import { useLearningStore } from '../../store/learningStore'
import { KnowledgeCheck } from './KnowledgeCheck'

const LEVEL_STYLE: Record<Level, string> = {
  bien: 'bg-bfa-green-500/30 text-[#A8E6B5]',
  medias: 'bg-bfa-gold-500/20 text-bfa-gold-500',
  practicar: 'bg-[#E8610C]/25 text-[#FFB48A]',
  sin_dato: 'bg-white/10 text-bfa-cream/50',
}

const rightHabits = (a: CheckAnswers | null) => HABIT_IDS.filter(id => a?.[id])

export function LearningReport({ mode }: { mode: 'solo' | 'multi' }) {
  const game = useActiveGame()
  const board = game?.board
  const diary = useLearningStore(s => s.diary)
  const partial = useLearningStore(s => s.partial)
  const commitment = useLearningStore(s => s.commitment)
  const commit = useLearningStore(s => s.commit)
  const before = useLearningStore(s => s.before)
  const after = useLearningStore(s => s.after)
  const trained = useLearningStore(s => s.trained)
  const closeGame = useLearningStore(s => s.closeGame)
  const saveAfter = useLearningStore(s => s.saveAfter)
  const [checking, setChecking] = useState(false)

  const report = useMemo(() => board ? buildReport(diary, board) : null, [diary, board])

  useEffect(() => {
    if (!report) return
    const games = closeGame()
    // Con la partida a medias, los números de conducta engañarían
    if (games !== null && !partial) trackAnonymous('learning_report', { mode, games, ...report.stats })
  }, [report, partial, mode, closeGame])

  if (!report) return null
  const focus = HABITS[report.focus]

  function finishCheck(answers: CheckAnswers) {
    const counts = saveAfter(answers)
    trackAnonymous('learning_check', {
      score: scoreOf(answers), right: rightHabits(answers), trained: counts,
      before: before ? scoreOf(before) : null, rightBefore: rightHabits(before),
    })
  }

  return (
    <section data-testid="learning-report" className="flex flex-col gap-4 rounded-2xl border border-bfa-gold-500/40 bg-black/25 p-4 text-left">
      <header>
        <h3 className="font-display font-bold text-lg text-bfa-gold-500">🌱 Tu finca en tres decisiones</h3>
        {partial && (
          <p className="text-[11px] text-bfa-cream/60">Volviste a entrar con la partida empezada: este resumen cuenta solo desde ahí.</p>
        )}
      </header>

      {report.decisions.length === 0 ? (
        <p className="text-sm text-bfa-cream/80">Esta vez ninguna decisión te costó ni te salvó mucho dinero.</p>
      ) : (
        <ol className="flex flex-col gap-2">
          {report.decisions.map((d, i) => (
            <li key={i} className={`rounded-xl border-l-4 bg-white/5 px-3 py-2 ${d.good ? 'border-bfa-green-300' : 'border-[#E8610C]'}`}>
              <p className="text-[10px] font-mono text-bfa-cream/50">Turno {d.round} · {d.good ? 'te ayudó' : 'te costó'}</p>
              <p className="text-sm text-bfa-cream leading-snug">{d.text}</p>
            </li>
          ))}
        </ol>
      )}

      <div className="flex flex-col gap-1.5">
        <h4 className="text-xs font-bold text-bfa-gold-500">Tus cinco hábitos</h4>
        {report.habits.map(h => (
          <div key={h.id} className="flex items-start gap-2 text-xs">
            <span aria-hidden>{HABITS[h.id].icon}</span>
            <p className="flex-1 text-bfa-cream/85 leading-snug"><strong>{HABITS[h.id].name}.</strong> {h.why}</p>
            <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${LEVEL_STYLE[h.level]}`}>{LEVEL_LABEL[h.level]}</span>
          </div>
        ))}
      </div>

      <p className="rounded-xl bg-bfa-gold-500/15 px-3 py-2 text-center text-sm text-bfa-cream">
        Tu regla para llevar: <strong className="text-bfa-gold-500">“{focus.rule}”</strong>
        <span className="mt-1 block text-[11px] text-bfa-cream/70">Para saber más, en el menú: Aprende, módulo {focus.module}, “{moduleById(focus.module).name}”.</span>
      </p>

      <div className="flex flex-col gap-2">
        <h4 className="text-xs font-bold text-bfa-gold-500">{commitment ? 'Tu compromiso' : '¿Qué vas a hacer esta semana? Elegí uno'}</h4>
        {commitment ? (
          <p role="status" className="text-sm text-bfa-cream leading-snug" data-testid="commitment">
            🤝 {HABITS[commitment].commitment}. <span className="text-bfa-cream/70">{HABITS[commitment].askBfa}</span>
          </p>
        ) : report.commitments.map(id => (
          <button
            key={id} type="button" data-testid="commitment-option"
            onClick={() => { commit(id); trackAnonymous('learning_commitment', { habit: id }) }}
            className="rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 px-3 py-2 text-left text-sm text-bfa-cream leading-snug"
          >
            {HABITS[id].icon} {HABITS[id].commitment}
          </button>
        ))}
      </div>

      {after ? (
        <p role="status" className="text-center text-sm text-bfa-cream/85">
          {scoreOf(after) >= PASS_SCORE ? '🎓' : '🌱'} {before && `Antes: ${scoreOf(before)} de ${CHECK_SIZE} · `}Ahora: {scoreOf(after)} de {CHECK_SIZE}
        </p>
      ) : !trained && (
        <button type="button" onClick={() => setChecking(true)} className="btn-gold w-full" data-testid="open-after-check">
          🧠 ¿Qué aprendiste? {CHECK_SIZE} preguntas
        </button>
      )}

      {checking && (
        <KnowledgeCheck moment="after" previous={before} onAnswered={finishCheck} onClose={() => setChecking(false)} />
      )}
    </section>
  )
}
