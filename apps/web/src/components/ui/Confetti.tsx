import { useMemo } from 'react'
import { currentFx } from '../../lib/fx-settings'
import { scaledCount } from '../../lib/fx-math'

const CONFETTI_EMOJIS = ['🌽', '💰', '🌾', '⭐', '🏆', '💰', '☕', '🌿']

const CONFETTI_KEYFRAMES = `
@keyframes confetti-fall {
  0%   { transform: translate3d(var(--cx, 0px), -10vh, 0) rotate(0deg); opacity: 0; }
  10%  { opacity: 1; }
  100% { transform: translate3d(var(--cx-end, 0px), 110vh, 0) rotate(720deg); opacity: 0; }
}
`

export function Confetti() {
  const pieces = useMemo(() => Array.from({ length: scaledCount(60, currentFx().particleScale) }, (_, i) => ({
    id: i,
    emoji: CONFETTI_EMOJIS[i % CONFETTI_EMOJIS.length],
    cx: `${Math.random() * 100 - 50}vw`,
    cxEnd: `${(Math.random() - 0.5) * 30}vw`,
    delay: Math.random() * 3,
    duration: 3 + Math.random() * 2.5,
    size: 18 + Math.random() * 16,
    rotate: Math.random() * 360,
    left: Math.random() * 100,
  })), [])
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
      <style>{CONFETTI_KEYFRAMES}</style>
      {pieces.map(p => (
        <div
          key={p.id}
          style={{
            position: 'absolute',
            left: `${p.left}%`,
            top: 0,
            opacity: 0,
            fontSize: `${p.size}px`,
            animation: `confetti-fall ${p.duration}s ${p.delay}s linear infinite`,
            // CSS custom properties pulled into the keyframe transform
            ['--cx' as string]: p.cx,
            ['--cx-end' as string]: p.cxEnd,
            transform: `rotate(${p.rotate}deg)`,
          } as React.CSSProperties}
        >
          {p.emoji}
        </div>
      ))}
    </div>
  )
}
