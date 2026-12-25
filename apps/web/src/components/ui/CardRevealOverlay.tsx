import { useEffect, useMemo, useState } from 'react'
import { useGameSource } from '../../store/useGameSource'
import { speakLine, stopLine } from '../../lib/voice-player'
import { usePresentationStore } from '../../store/presentationStore'
import { BfaLeaf } from './ContractCard'
import { CardMoneyLine } from './CardMoneyLine'
import { sfx } from '../../lib/sfx'
import type { Card } from '@agropoly/game-engine'

const KEYFRAMES = `
@keyframes card-enter {
  0%   { opacity: 0; transform: translate(-50%, -30%) scale(0.4) rotateY(180deg); }
  60%  { opacity: 1; transform: translate(-50%, -50%) scale(1.1) rotateY(180deg); }
  100% { opacity: 1; transform: translate(-50%, -50%) scale(1)   rotateY(180deg); }
}
@keyframes card-flip {
  0%   { transform: translate(-50%, -50%) scale(1) rotateY(180deg); }
  50%  { transform: translate(-50%, -50%) scale(1.06) rotateY(90deg); }
  100% { transform: translate(-50%, -50%) scale(1) rotateY(0deg); }
}
@keyframes card-exit {
  0%   { opacity: 1; transform: translate(-50%, -50%) scale(1) rotateY(0deg); }
  100% { opacity: 0; transform: translate(-50%, -50%) scale(0.6) rotateY(0deg) translateY(100px); }
}
@keyframes coin-rain {
  0%   { transform: translateY(-30vh) translateX(var(--cx,0)) rotate(0deg); opacity: 0; }
  10%  { opacity: 1; }
  100% { transform: translateY(60vh) translateX(var(--cx-end,0)) rotate(720deg); opacity: 0; }
}
@keyframes lightning-strike {
  0%, 100% { opacity: 0; }
  20%, 60% { opacity: 1; }
}
@keyframes typewriter-caret {
  0%, 100% { opacity: 1; } 50% { opacity: 0; }
}
@keyframes ring-pulse {
  0%   { transform: translate(-50%, -50%) scale(0.8); opacity: 0.8; }
  100% { transform: translate(-50%, -50%) scale(2.5); opacity: 0; }
}
`

// Visual effect type derived from card.effect.action
type EffectKind = 'coin-rain' | 'lightning' | 'sparkles' | 'jail' | 'compass' | 'hammers' | 'none'

function effectKindForCard(card: Card): EffectKind {
  switch (card.effect.action) {
    case 'collect':
    case 'collect_from_players':       return 'coin-rain'
    case 'pay':
    case 'pay_per_building':           return 'hammers'
    case 'go_to_jail':                 return 'jail'
    case 'move':
    case 'move_relative':
    case 'move_nearest_unowned':       return 'compass'
    case 'jail_free':                  return 'sparkles'
    default:                           return 'none'
  }
}

function CoinRain() {
  const coins = useMemo(() => Array.from({ length: 14 }, (_, i) => ({
    id: i,
    left: 10 + Math.random() * 80,
    cx: `${(Math.random() - 0.5) * 8}vw`,
    cxEnd: `${(Math.random() - 0.5) * 18}vw`,
    delay: Math.random() * 0.8,
    duration: 1.4 + Math.random() * 1.2,
    emoji: Math.random() > 0.4 ? '💰' : '🌽',
  })), [])
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
      {coins.map(c => (
        <div
          key={c.id}
          style={{
            position: 'absolute',
            left: `${c.left}%`,
            top: 0,
            fontSize: '28px',
            animation: `coin-rain ${c.duration}s ${c.delay}s ease-in infinite`,
            ['--cx' as string]: c.cx,
            ['--cx-end' as string]: c.cxEnd,
          } as React.CSSProperties}
        >
          {c.emoji}
        </div>
      ))}
    </div>
  )
}

function LightningBurst() {
  return (
    <div
      style={{
        position: 'absolute', inset: 0,
        background: 'radial-gradient(circle at 50% 40%, rgba(255,255,200,0.6) 0%, transparent 35%)',
        animation: 'lightning-strike 0.8s ease-out 2 alternate',
        pointerEvents: 'none',
      }}
    />
  )
}

function PulseRings() {
  return (
    <>
      {[0, 0.3, 0.6].map(d => (
        <div
          key={d}
          style={{
            position: 'absolute', top: '50%', left: '50%',
            width: '460px', height: '460px',
            border: '2px solid rgba(245,197,24,0.4)',
            borderRadius: '50%',
            animation: `ring-pulse 2s ${d}s ease-out infinite`,
            pointerEvents: 'none',
          }}
        />
      ))}
    </>
  )
}

interface Props { mode: 'solo' | 'multi' }

type Phase = 'idle' | 'enter' | 'flip' | 'shown' | 'exit'

export function CardRevealOverlay({ mode }: Props) {
  const game        = useGameSource(mode).game
  const pending     = useGameSource(mode).pending
  const pendingCard = useGameSource(mode).pendingCard

  const [phase, setPhase] = useState<Phase>('idle')
  const [typedText, setTypedText] = useState('')
  const [card, setCard] = useState<Card | null>(null)

  // Trigger: pending becomes 'apply_card' and we have a pendingCard
  useEffect(() => {
    if (pending !== 'apply_card' || !pendingCard) {
      setPhase('idle')
      setCard(null)
      setTypedText('')
      return
    }
    setCard(pendingCard)
    setPhase('enter')
    usePresentationStore.getState().setCardOpen(true)
    sfx.card()

    const t1 = setTimeout(() => setPhase('flip'), 700)
    const t2 = setTimeout(() => {
      setPhase('shown')
      // Narrate once revealed
      const narrator = pendingCard.type === 'riesgo' ? 'la_tormenta' : 'don_fomento'
      void speakLine(narrator, `${pendingCard.title}. ${pendingCard.text}`, { mascot: narrator })
    }, 1500)

    // Typewriter for the body text once visible
    let typeTimer: ReturnType<typeof setInterval> | null = null
    const t3 = setTimeout(() => {
      const fullText = pendingCard.text
      let i = 0
      typeTimer = setInterval(() => {
        i++
        setTypedText(fullText.slice(0, i))
        if (i >= fullText.length && typeTimer) clearInterval(typeTimer)
      }, 28)
    }, 1500)

    return () => {
      clearTimeout(t1); clearTimeout(t2); clearTimeout(t3)
      if (typeTimer) clearInterval(typeTimer)
      stopLine()
      usePresentationStore.getState().setCardOpen(false)
    }
  }, [pending, pendingCard?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!card || phase === 'idle') return null

  const isCosecha = card.type === 'cosecha'
  const accent = isCosecha ? '#F28C2A' : '#F5D800'
  const title  = isCosecha ? 'COSECHA' : 'IMPREVISTOS'
  const fxKind = effectKindForCard(card)

  // Active animation based on phase
  const animation =
    phase === 'enter' ? 'card-enter 0.7s cubic-bezier(0.34,1.56,0.64,1) forwards'
  : phase === 'flip'  ? 'card-flip 0.8s cubic-bezier(0.4,0,0.2,1) forwards'
  : phase === 'exit'  ? 'card-exit 0.5s ease-in forwards'
  : undefined

  const facingFront = phase === 'shown' || phase === 'exit'

  const farmer = (
    <img
      src={isCosecha ? '/bfa/productora.webp' : '/bfa/productor.webp'}
      alt=""
      className="h-[82%] self-end object-contain shrink-0"
      style={{ maxWidth: '27%' }}
    />
  )

  return (
    <>
      <style>{KEYFRAMES}</style>
      <div
        style={{
          position: 'fixed', inset: 0, zIndex: 95,
          background: 'radial-gradient(ellipse at center, rgba(0,0,0,0.6) 0%, rgba(0,0,0,0.9) 80%)',
          backdropFilter: 'blur(8px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}
        onClick={() => game && setPhase('exit')}
      >
        {/* FX layers — coins, lightning, rings — only when shown */}
        {phase === 'shown' && fxKind === 'coin-rain'  && <CoinRain />}
        {phase === 'shown' && fxKind === 'jail'       && <LightningBurst />}
        {phase === 'shown' && fxKind === 'sparkles'   && <PulseRings />}
        {phase === 'shown' && fxKind === 'lightning'  && <LightningBurst />}

        {/* Cuánto se recibe o se paga, justo debajo de la tarjeta */}
        {phase === 'shown' && (
          <div style={{ position: 'absolute', left: 0, right: 0, top: 'calc(50% + min(94vw, 470px) * 0.306 + 14px)' }}>
            <CardMoneyLine card={card} mode={mode} large />
          </div>
        )}

        {/* 3D card container: apaisada, como la tarjeta impresa */}
        <div
          style={{
            position: 'absolute', top: '50%', left: '50%',
            width: 'min(94vw, 470px)', aspectRatio: '1063 / 650',
            // Al terminar la animación la carta debe seguir centrada
            transform: 'translate(-50%, -50%)',
            perspective: '1500px',
            pointerEvents: 'none',
            animation,
            transformStyle: 'preserve-3d',
          }}
          onAnimationEnd={(e) => {
            // Don't react to FX child animations
            if ((e.target as HTMLElement).dataset?.role !== 'card') return
            if (phase === 'exit') {
              setPhase('idle')
              setCard(null)
              setTypedText('')
            }
          }}
          data-role="card"
        >
          {/* Reverso (se ve hasta que la carta gira) */}
          <img
            src={isCosecha ? '/bfa/cosecha.webp' : '/bfa/imprevistos.webp'}
            alt={title}
            style={{
              position: 'absolute', inset: 0, width: '100%', height: '100%',
              borderRadius: '10px', display: facingFront ? 'none' : 'block',
              transform: 'rotateY(180deg)', boxShadow: '0 30px 80px rgba(0,0,0,0.6)',
            }}
          />

          {/* Anverso */}
          <div
            data-testid="event-card"
            style={{
              position: 'absolute', inset: 0,
              borderRadius: '10px', background: '#FFFFFF',
              border: `8px solid ${accent}`,
              boxShadow: '0 30px 80px rgba(0,0,0,0.6)',
              display: facingFront ? 'flex' : 'none',
              alignItems: 'stretch', gap: '8px',
              padding: '10px 10px 0',
              backfaceVisibility: 'hidden',
              color: '#0E2F52',
            }}
          >
            {!isCosecha && farmer}
            <div className={`flex-1 min-w-0 flex flex-col pb-2 ${isCosecha ? 'items-start text-left' : 'items-end text-right'}`}>
              <div className={`flex w-full ${isCosecha ? 'justify-start' : 'justify-end'}`}><BfaLeaf size={28} /></div>
              <p className="font-extrabold text-lg leading-tight border-b-2 mt-1 mb-1.5" style={{ borderColor: '#0E2F52' }}>{title}</p>
              <p className="font-bold text-sm leading-tight">{card.icon} {card.title}</p>
              <p className="text-[13px] leading-snug text-black mt-1">
                {typedText}
                {typedText.length < card.text.length && (
                  <span style={{ animation: 'typewriter-caret 0.8s steps(1) infinite' }}>▎</span>
                )}
              </p>
              <p className="mt-auto text-[9px] font-mono tracking-widest text-black/40">TOCÁ PARA CONTINUAR</p>
            </div>
            {isCosecha && farmer}
          </div>
        </div>
      </div>
    </>
  )
}
