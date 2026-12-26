import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { RulesModal } from '../components/ui/RulesModal'
import { ShareGame } from '../components/ui/ShareGame'
import { RightsNotice } from '../components/ui/RightsNotice'
import { RIGHTS_LINE } from '../lib/rights'
import { IntroCinematic } from '../intro/IntroCinematic'
import { introWanted, markIntroSeen } from '../intro/intro-policy'

// Al abrir la aplicación se ve la introducción animada, que termina justo sobre el logo de esta pantalla.
// Al volver al menú (o con «reducir movimiento») el menú aparece por pasos, en ~3 s. Un toque la salta.

const KEYFRAMES = `
@keyframes splash-glow {
  0%   { opacity: 0; transform: scale(0.5); }
  50%  { opacity: 1; transform: scale(1.1); }
  100% { opacity: 0.6; transform: scale(1); }
}
@keyframes splash-rise {
  0%   { opacity: 0; transform: translateY(40px) scale(0.94); filter: blur(8px); }
  60%  { opacity: 1; filter: blur(0); }
  100% { opacity: 1; transform: translateY(0) scale(1); filter: blur(0); }
}
@keyframes splash-shimmer {
  0%   { background-position: -200% 0; }
  100% { background-position: 200% 0; }
}
@keyframes splash-particle {
  0%   { transform: translateY(110vh) translateX(var(--px-from, 0)) rotate(0deg); opacity: 0; }
  10%  { opacity: 0.6; }
  90%  { opacity: 0.4; }
  100% { transform: translateY(-15vh) translateX(var(--px-to, 0)) rotate(360deg); opacity: 0; }
}
`

const PARTICLE_EMOJI = ['🌽', '☕', '💰', '🌾', '⭐']

function Particles() {
  const pieces = useMemo(() => Array.from({ length: 24 }, (_, i) => ({
    id: i,
    emoji: PARTICLE_EMOJI[i % PARTICLE_EMOJI.length],
    left: Math.random() * 100,
    delay: Math.random() * 6,
    duration: 8 + Math.random() * 6,
    size: 14 + Math.random() * 14,
    pxFrom: `${(Math.random() - 0.5) * 60}vw`,
    pxTo:   `${(Math.random() - 0.5) * 80}vw`,
  })), [])
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
      {pieces.map(p => (
        <div
          key={p.id}
          style={{
            position: 'absolute',
            left: `${p.left}%`, bottom: 0,
            fontSize: `${p.size}px`,
            opacity: 0,
            animation: `splash-particle ${p.duration}s ${p.delay}s linear infinite`,
            ['--px-from' as string]: p.pxFrom,
            ['--px-to' as string]:   p.pxTo,
          } as React.CSSProperties}
        >
          {p.emoji}
        </div>
      ))}
    </div>
  )
}

const RISE = 'cubic-bezier(0.34,1.56,0.64,1)'

export function Component() {
  const navigate = useNavigate()
  const [phase, setPhase] = useState<0 | 1 | 2 | 3 | 4>(0)
  // playing: tapa todo · leaving: el menú ya está y caen las últimas hojas · off: terminó o no se mostró
  const [intro, setIntro] = useState<'playing' | 'leaving' | 'off'>(() => (introWanted() ? 'playing' : 'off'))
  const [landed, setLanded] = useState(false)
  const [showRules, setShowRules] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [showRights, setShowRights] = useState(false)
  const logoRef = useRef<HTMLImageElement>(null)
  const playing = intro === 'playing'

  useEffect(() => {
    if (playing) { markIntroSeen(); return }
    // Nunca hacia atrás: al saltar la introducción, el menú no debe volver a esconderse
    const reach = (n: 1 | 2 | 3 | 4) => setPhase(p => (p > n ? p : n))
    const t1 = setTimeout(() => reach(1), 200)   // gold flash
    const t2 = setTimeout(() => reach(2), 900)   // badge
    const t3 = setTimeout(() => reach(3), 1800)  // logo + tagline
    const t4 = setTimeout(() => reach(4), 3000)  // buttons
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); clearTimeout(t4) }
  }, [playing])

  const skipIntro = () => setPhase(4)
  const onLand = useCallback(() => { setLanded(true); setPhase(4); setIntro('leaving') }, [])
  const onEnd = useCallback(() => { setPhase(4); setIntro('off') }, [])
  const replay = () => { setLanded(false); setPhase(0); window.scrollTo(0, 0); setIntro('playing') }

  // Mientras corre la introducción todo ocupa ya su lugar, escondido, para que el logo no se mueva al llegar
  const shows = (n: number) => playing || phase >= n
  const rise = (seconds: number, delay = 0, ease = RISE) =>
    playing ? { visibility: 'hidden' as const } : { animation: `splash-rise ${seconds}s ${ease} ${delay}s both` }

  return (
    <div
      onClick={!playing && phase < 4 ? skipIntro : undefined}
      className="min-h-screen py-8 bg-bfa-dark flex flex-col items-center justify-center relative overflow-hidden"
      style={{ cursor: !playing && phase < 4 ? 'pointer' : 'default' }}
    >
      <style>{KEYFRAMES}</style>

      {/* Particles in background */}
      <Particles />

      {/* Gold flash on phase 1 (radial expanding glow) */}
      <div
        className="absolute inset-0"
        style={{
          background: 'radial-gradient(ellipse 60% 50% at 50% 45%, rgba(245,197,24,0.25) 0%, transparent 65%)',
          animation: phase >= 1 ? 'splash-glow 1.5s ease-out forwards' : 'none',
          opacity: 0,
        }}
      />

      {/* Green ambient glow always-on */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,rgba(46,139,74,0.3)_0%,transparent_70%)]" />

      <div className="relative z-10 flex flex-col items-center gap-6">
        {/* Phase 2 — el logo del BFA va dentro de la imagen de la portada */}
        {shows(2) && (
          <p
            className="text-bfa-gold-500/70 font-mono text-[10px] tracking-[4px] uppercase"
            style={rise(0.7)}
          >
            Est. 1973 · El Salvador
          </p>
        )}

        {/* Logo — phase 3 */}
        {shows(3) && (
          <h1 style={landed ? undefined : rise(0.9)}>
            <img
              ref={logoRef}
              src="/bfa/logo-agropoly.webp"
              alt="AGROPOLY y Educación Financiera, Banco de Fomento Agropecuario"
              width={1386} height={588}
              className="w-[min(92vw,560px)] h-auto rounded-2xl shadow-2xl"
            />
          </h1>
        )}

        {/* Tagline — phase 3 */}
        {shows(3) && (
          <p
            className="font-display italic text-bfa-cream/60 text-xl"
            style={rise(0.9, landed ? 0 : 0.25)}
          >
            Sembrando progreso desde 1973
          </p>
        )}

        {/* Buttons — phase 4, staggered */}
        {shows(4) && (
          <div className="flex flex-col gap-3 mt-4 w-72">
            {[
              { label: 'Nueva Partida',     gold: true,  onClick: () => navigate('/lobby') },
              { label: '🎓 Aprende Educación Financiera BFA', gold: false, onClick: () => navigate('/aprende') },
              { label: '📖 Cómo Jugar',     gold: false, onClick: () => setShowRules(true) },
              { label: '📤 Compartir el juego', gold: false, onClick: () => setSharing(true) },
              { label: '🌽 Reto del Día', gold: false, onClick: () => navigate('/reto') },
              { label: '🌾 Historias del Campo', gold: false, onClick: () => navigate('/historias') },
              { label: '🏆 Leaderboard',    gold: false, onClick: () => navigate('/leaderboard') },
              { label: '🎖️ Mis Logros',     gold: false, onClick: () => navigate('/achievements') },
              { label: 'Dashboard Analytics', gold: false, onClick: () => navigate('/dashboard') },
            ].map((b, i) => (
              <button
                key={b.label}
                onClick={(e) => { e.stopPropagation(); b.onClick() }}
                className={b.gold ? 'btn-gold text-center' : 'btn-secondary text-center'}
                style={rise(0.6, i * 0.1)}
              >
                {b.label}
              </button>
            ))}
          </div>
        )}

        {/* Footer hint */}
        {shows(4) && (
          <footer
            className="flex flex-col items-center gap-2 mt-8 px-6 text-center"
            style={rise(0.5, 0.6, 'ease-out')}
          >
            <p className="text-bfa-cream/30 text-xs font-mono tracking-widest">🌾 AGROPOLY BFA — VERSIÓN APEX</p>
            <p className="max-w-sm text-bfa-cream/60 text-xs leading-snug">{RIGHTS_LINE}</p>
            <div className="flex flex-wrap justify-center">
              <button type="button" onClick={() => setShowRights(true)} className="px-3 py-2 text-xs text-bfa-green-300 underline">
                Derechos y marcas
              </button>
              <button type="button" onClick={replay} className="px-3 py-2 text-xs text-bfa-green-300 underline">
                Ver la introducción
              </button>
            </div>
          </footer>
        )}
      </div>

      {/* Skip hint during intro */}
      {!playing && phase < 4 && (
        <p className="absolute bottom-6 left-1/2 -translate-x-1/2 text-bfa-cream/30 text-xs font-mono tracking-widest">
          click para saltar
        </p>
      )}

      {intro !== 'off' && <IntroCinematic logoRef={logoRef} onLand={onLand} onEnd={onEnd} />}

      {showRules && <RulesModal onClose={() => setShowRules(false)} />}
      {sharing && <ShareGame onClose={() => setSharing(false)} />}
      {showRights && <RightsNotice onClose={() => setShowRights(false)} />}
    </div>
  )
}
