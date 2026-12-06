import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MaicitaSVG } from '../components/ui/MascotOverlay'
import { GLOSARIO } from '../lib/glosario'
import { track } from '../lib/analytics'
import { playHaptic } from '../lib/haptics'
import {
  dateKey, challengeForDate, streakToShow, resultMessage, streakMessage, QUESTIONS_PER_DAY,
  type ChallengeQuestion,
} from '../lib/daily-challenge'
import { getDayRecord, getStreakState, saveDayResult, type DayRecord } from '../lib/daily-store'
import { buildDailyShareModel } from '../lib/daily-share'
import { shareResult, SHARE_MESSAGES } from '../lib/share-result'
import type { Achievement } from '../lib/achievements'
import type { StreakState } from '../lib/daily-challenge'

type Phase = 'intro' | 'quiz' | 'done'

function MaicitaSays({ text, mood }: { text: string; mood: 'happy' | 'excited' | 'worried' | 'neutral' }) {
  return (
    <div className="flex items-end gap-2">
      {/* El SVG mide 100×158: se reduce para dejar espacio en pantallas de celular */}
      <div className="shrink-0 overflow-hidden" style={{ width: 62, height: 98 }} aria-hidden>
        <div style={{ transform: 'scale(0.62)', transformOrigin: 'top left' }}>
          <MaicitaSVG mood={mood} />
        </div>
      </div>
      <p
        data-testid="maicita-says"
        className="glass-card px-3 py-2 text-sm text-bfa-cream/90 leading-snug flex-1"
      >
        {text}
      </p>
    </div>
  )
}

function ConceptCard({ concept }: { concept: string }) {
  const c = GLOSARIO[concept]
  if (!c) return null
  return (
    <div className="rounded-xl bg-white/5 border border-white/10 p-3 text-xs text-bfa-cream/80 leading-snug">
      <p className="font-mono tracking-wider text-bfa-gold-500 uppercase mb-1">📖 {c.termino}</p>
      <p>{c.definicion}</p>
      <p className="text-bfa-cream/55 mt-1">{c.analogia}</p>
    </div>
  )
}

export function Component() {
  const navigate = useNavigate()
  const today = useMemo(() => dateKey(new Date()), [])
  const challenge = useMemo(() => challengeForDate(today), [today])

  const saved0 = useMemo(() => getDayRecord(today), [today])
  const [phase, setPhase] = useState<Phase>(saved0 ? 'done' : 'intro')
  const [record, setRecord] = useState<DayRecord | null>(saved0)
  const [streak, setStreak] = useState<StreakState>(() => getStreakState())
  const [newAch, setNewAch] = useState<Achievement[]>([])

  const [idx, setIdx] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [picked, setPicked] = useState<string | null>(null)
  const [shareMsg, setShareMsg] = useState('')
  const [sharing, setSharing] = useState(false)

  const q: ChallengeQuestion | undefined = challenge.questions[idx]
  const doneToday = phase === 'done'
  const shown = streakToShow(streak, today)

  function start() {
    track('daily_challenge_started', { day: today })
    setPhase('quiz')
  }

  function pick(optionId: string) {
    if (!q || picked) return
    setPicked(optionId)
    setAnswers(a => ({ ...a, [q.id]: optionId }))
    playHaptic(optionId === q.correctId ? 'achievement' : 'toggle')
  }

  function next() {
    if (!q || !picked) return
    if (idx + 1 < challenge.questions.length) {
      setIdx(idx + 1)
      setPicked(null)
      return
    }
    const res = saveDayResult(today, challenge, { ...answers })
    setRecord(res.record)
    setStreak(res.streak)
    setNewAch(res.newAchievements)
    setPhase('done')
    if (!res.alreadyDone) {
      track('daily_challenge_completed', { correct: res.record.correct, total: res.record.total, streak: res.streak.current })
    }
  }

  async function share() {
    if (!record) return
    setSharing(true); setShareMsg('')
    try {
      const model = buildDailyShareModel({
        dateKey: today,
        questions: challenge.questions.map(qq => ({
          concept: GLOSARIO[qq.concept]?.termino ?? qq.concept,
          correct: record.answers[qq.id] === qq.correctId,
        })),
        streak: shown,
        url: `${window.location.origin}/reto`,
      })
      const { renderShareCard } = await import('../lib/share-card-render')
      const blob = await renderShareCard(model)
      track('share_card_generated', { mode: 'daily', correct: record.correct })
      const outcome = await shareResult({ blob, text: model.text, title: 'Reto diario AGROPOLY BFA', filename: 'agropoly-reto-diario.jpg' })
      if (outcome !== 'cancelled' && outcome !== 'failed') track('share_card_shared', { mode: 'daily', method: outcome })
      setShareMsg(SHARE_MESSAGES[outcome])
    } catch {
      setShareMsg(SHARE_MESSAGES.failed)
    } finally {
      setSharing(false)
    }
  }

  return (
    <div className="min-h-screen bg-bfa-dark flex flex-col items-center p-4 pt-6 sm:p-6">
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_60%_40%_at_50%_0%,rgba(46,139,74,0.2)_0%,transparent_70%)]" />
      <div className="relative z-10 w-full max-w-md flex flex-col gap-4">
        <header className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-mono tracking-widest text-bfa-cream/50 uppercase">Reto diario</p>
            <h2 className="font-display font-bold text-2xl text-bfa-gold-500">🌽 Aprendé 3 minutos</h2>
          </div>
          <button onClick={() => navigate('/')} className="btn-secondary text-sm">Inicio</button>
        </header>

        {/* Racha: siempre en positivo */}
        <p data-testid="streak" className="text-xs font-mono text-bfa-cream/70 glass-card px-3 py-2">
          🔥 {streakMessage(shown, streak.best, doneToday)}
        </p>

        {phase === 'intro' && (
          <>
            <MaicitaSays mood="excited" text="¡Hola! Soy Maicita. Hoy practicamos 3 preguntas cortas de plata y campo. No hay prisa ni castigo: ¡a aprender!" />
            <button data-testid="start" className="btn-gold" onClick={start}>Empezar ({QUESTIONS_PER_DAY} preguntas)</button>
          </>
        )}

        {phase === 'quiz' && q && (
          <>
            <div className="flex gap-1.5" aria-label={`Pregunta ${idx + 1} de ${challenge.questions.length}`}>
              {challenge.questions.map((_, i) => (
                <div key={i} className={`h-1.5 flex-1 rounded-full ${i < idx ? 'bg-bfa-green-500' : i === idx ? 'bg-bfa-gold-500' : 'bg-white/15'}`} />
              ))}
            </div>
            <p data-testid="scenario" className="glass-card p-4 text-bfa-cream leading-snug">{q.scenario}</p>
            <div className="flex flex-col gap-2" role="group" aria-label="Opciones">
              {q.options.map(o => {
                const isPicked = picked === o.id
                const isCorrect = o.id === q.correctId
                const reveal = picked !== null
                const tone = !reveal ? 'border-white/15 bg-white/5 hover:border-bfa-gold-500/50'
                  : isCorrect ? 'border-bfa-green-500 bg-bfa-green-500/15'
                  : isPicked ? 'border-bfa-amber/70 bg-bfa-amber/10'
                  : 'border-white/10 bg-white/5 opacity-60'
                return (
                  <button
                    key={o.id}
                    data-testid={`opt-${o.id}`}
                    data-correct={reveal ? String(isCorrect) : undefined}
                    disabled={reveal}
                    onClick={() => pick(o.id)}
                    className={`text-left rounded-xl border px-4 py-3 text-sm text-bfa-cream transition-colors ${tone}`}
                  >
                    {reveal && isCorrect ? '✅ ' : reveal && isPicked ? '💡 ' : ''}{o.text}
                  </button>
                )
              })}
            </div>
            {picked && (
              <div role="status" className="flex flex-col gap-3">
                <MaicitaSays
                  mood={picked === q.correctId ? 'excited' : 'happy'}
                  text={`${picked === q.correctId ? '¡Eso es! ' : '¡Casi! Fijate: '}${q.why}`}
                />
                <ConceptCard concept={q.concept} />
                <button data-testid="next" className="btn-gold" onClick={next}>
                  {idx + 1 < challenge.questions.length ? 'Siguiente' : 'Ver mi resultado'}
                </button>
              </div>
            )}
          </>
        )}

        {phase === 'done' && record && (
          <>
            <div className="glass-card p-4 text-center">
              <p data-testid="squares" className="text-3xl tracking-widest">
                {challenge.questions.map(qq => (record.answers[qq.id] === qq.correctId ? '🟩' : '🟨')).join('')}
              </p>
              <p data-testid="score" className="font-display font-bold text-2xl text-bfa-gold-500 mt-1">{record.correct} / {record.total}</p>
            </div>
            <MaicitaSays mood={record.correct === record.total ? 'excited' : 'happy'} text={resultMessage(record.correct, record.total)} />

            {newAch.length > 0 && (
              <div data-testid="new-achievements" className="glass-card p-3 flex flex-col gap-1.5">
                <p className="text-xs font-mono tracking-widest text-bfa-gold-500 uppercase">🏆 Logro nuevo</p>
                {newAch.map(a => (
                  <p key={a.id} className="text-sm text-bfa-cream">{a.icon} <b>{a.title}</b> — <span className="text-bfa-cream/60">{a.description}</span></p>
                ))}
              </div>
            )}

            <div className="flex flex-col gap-2">
              <button data-testid="share" className="btn-gold" onClick={share} disabled={sharing}>
                {sharing ? 'Preparando…' : '📤 Compartir mi resultado'}
              </button>
              {shareMsg && <p className="text-center text-xs font-mono text-bfa-cream/60">{shareMsg}</p>}
              <p className="text-center text-xs text-bfa-cream/50">Mañana hay un reto nuevo. ¡Te esperamos!</p>
            </div>

            <details className="rounded-xl border border-white/10 bg-white/5 p-3">
              <summary className="cursor-pointer text-sm text-bfa-cream/80">Repasar las respuestas de hoy</summary>
              <div className="flex flex-col gap-3 mt-3">
                {challenge.questions.map(qq => {
                  const right = qq.options.find(o => o.id === qq.correctId)!
                  return (
                    <div key={qq.id} className="text-xs text-bfa-cream/80 leading-snug">
                      <p className="text-bfa-cream">{qq.scenario}</p>
                      <p className="text-bfa-green-300 mt-1">✅ {right.text}</p>
                      <p className="text-bfa-cream/55 mt-0.5">{qq.why}</p>
                    </div>
                  )
                })}
              </div>
            </details>
          </>
        )}
      </div>
    </div>
  )
}
