// Las cinco preguntas de antes y después. Antes de jugar no se dice cuáles estaban bien; después sí,
// con el porqué. Siempre se pueden saltar.

import { useState } from 'react'
import { createPortal } from 'react-dom'
import { buildCheck, scoreOf, CHECK_SIZE, PASS_SCORE, type CheckAnswers } from '../../lib/knowledge-check'
import { HABITS } from '../../lib/habits'

interface Props {
  moment: 'before' | 'after'
  /** Respuestas de antes de jugar, para comparar. */
  previous?: CheckAnswers | null
  /** Se llama al contestar la última. */
  onAnswered: (answers: CheckAnswers) => void
  /** Se llama al cerrar, haya contestado o no. */
  onClose: () => void
}

type Stage = 'intro' | 'questions' | 'done'

export function KnowledgeCheck({ moment, previous, onAnswered, onClose }: Props) {
  const [questions] = useState(() => buildCheck(Date.now()))
  const [stage, setStage] = useState<Stage>(moment === 'before' ? 'intro' : 'questions')
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [answers, setAnswers] = useState<CheckAnswers>({})

  const question = questions[index]!
  const reveal = moment === 'after' && picked !== null

  function next() {
    if (picked === null) return
    const all = { ...answers, [question.habit]: question.options[picked]!.correct }
    setAnswers(all)
    setPicked(null)
    if (index + 1 < questions.length) { setIndex(index + 1); return }
    setStage('done')
    onAnswered(all)
  }

  const score = scoreOf(answers)

  return createPortal(
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-black/75 overflow-y-auto"
      role="dialog" aria-modal="true" aria-labelledby="check-title" data-testid={`check-${moment}`}
    >
      <div className="glass-card w-full max-w-md p-5 my-auto flex flex-col gap-3 !bg-[#0f2a17]">
        {stage === 'intro' && (
          <>
            <p id="check-title" className="font-display font-bold text-xl text-bfa-gold-500 text-center">🧠 Antes de empezar</p>
            <p className="text-sm text-bfa-cream/85 text-center leading-snug">
              Son {CHECK_SIZE} preguntas cortas, de un minuto. Al terminar la partida las repetimos para ver qué aprendiste.
              No se guarda tu nombre.
            </p>
            <button type="button" autoFocus onClick={() => setStage('questions')} className="btn-gold w-full">¡Dale!</button>
            <button type="button" onClick={onClose} className="btn-secondary w-full" data-testid="check-skip">Ahora no, quiero jugar</button>
          </>
        )}

        {stage === 'questions' && (
          <>
            <div className="flex items-center justify-between text-[11px] font-mono text-bfa-cream/50">
              <span>Pregunta {index + 1} de {questions.length}</span>
              <button type="button" onClick={onClose} className="underline">Saltar</button>
            </div>
            <p id="check-title" className="text-base text-bfa-cream leading-snug">{question.scenario}</p>
            <div className="flex flex-col gap-2">
              {question.options.map((o, i) => {
                const tone = reveal && o.correct ? 'border-bfa-green-300 bg-bfa-green-500/25'
                  : reveal && i === picked ? 'border-red-400 bg-red-500/20'
                  : i === picked ? 'border-bfa-gold-500 bg-bfa-gold-500/15'
                  : 'border-white/15 bg-white/5'
                return (
                  <button
                    key={o.text} type="button" disabled={reveal} aria-pressed={i === picked}
                    onClick={() => setPicked(i)} data-testid="check-option"
                    className={`rounded-xl border px-3 py-2.5 text-left text-sm text-bfa-cream leading-snug ${tone}`}
                  >
                    {o.text}{reveal && o.correct && ' ✓'}{reveal && i === picked && !o.correct && ' ✗'}
                  </button>
                )
              })}
            </div>
            {reveal && <p role="status" className="text-xs text-bfa-cream/80 leading-snug">💡 {question.why}</p>}
            <button type="button" onClick={next} disabled={picked === null} className="btn-gold w-full disabled:opacity-30">
              {index + 1 < questions.length ? 'Siguiente' : 'Terminar'}
            </button>
          </>
        )}

        {stage === 'done' && moment === 'before' && (
          <>
            <p id="check-title" className="font-display font-bold text-xl text-bfa-gold-500 text-center">¡Listo!</p>
            <p className="text-sm text-bfa-cream/85 text-center">Ahora a jugar. Al final vemos juntos las respuestas.</p>
            <button type="button" autoFocus onClick={onClose} className="btn-gold w-full">🎲 A jugar</button>
          </>
        )}

        {stage === 'done' && moment === 'after' && (
          <>
            <p id="check-title" className="font-display font-bold text-xl text-bfa-gold-500 text-center">
              {score >= PASS_SCORE ? '🎓 ¡Muy bien!' : '🌱 Vas por buen camino'}
            </p>
            <p className="text-center text-sm text-bfa-cream/85" data-testid="check-score">
              {previous && `Antes: ${scoreOf(previous)} de ${CHECK_SIZE} · `}Ahora: {score} de {CHECK_SIZE}
            </p>
            {questions.filter(q => !answers[q.habit]).map(q => (
              <p key={q.habit} className="text-xs text-bfa-cream/80 leading-snug">
                {HABITS[q.habit].icon} Para repasar: <em>“{HABITS[q.habit].rule}”</em>
              </p>
            ))}
            <button type="button" autoFocus onClick={onClose} className="btn-gold w-full">Volver</button>
          </>
        )}
      </div>
    </div>,
    document.body,
  )
}
