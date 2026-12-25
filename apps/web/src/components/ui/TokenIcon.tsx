// Fichas animadas con articulaciones y cuatro estados.
// Las mascotas del BFA son animaciones pregeneradas a partir de su arte original.
import type { TokenId } from '@agropoly/game-engine'

export type Mood = 'wait' | 'turn' | 'party' | 'sad'

const INK = '#3A2A1C'
const S = { stroke: INK, strokeWidth: 3, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }

function Eyes({ x = 50, y = 56, gap = 11 }: { x?: number; y?: number; gap?: number }) {
  return (
    <>
      <g className="tk-open">
        <g className="tk-blink">
          {[-gap, gap].map(d => (
            <g key={d}>
              <ellipse cx={x + d} cy={y} rx="4.6" ry="5.8" fill={INK} />
              <circle cx={x + d + 1.6} cy={y - 2} r="1.7" fill="#fff" />
            </g>
          ))}
        </g>
      </g>
      <g className="tk-happy" fill="none" {...S} strokeWidth={3.6}>
        {[-gap, gap].map(d => <path key={d} d={`M${x + d - 5} ${y + 2}q5-8 10 0`} />)}
      </g>
      <g className="tk-brows" fill="none" {...S}>
        <path d={`M${x - gap - 6} ${y - 7}l10-4M${x + gap + 6} ${y - 7}l-10-4`} />
      </g>
    </>
  )
}

function Face({ x = 50, y = 56, gap = 11 }: { x?: number; y?: number; gap?: number }) {
  return (
    <g>
      <Eyes x={x} y={y} gap={gap} />
      <path className="tk-smile" d={`M${x - 6} ${y + 10} q6 7 12 0`} fill="none" {...S} />
      <path className="tk-frown" d={`M${x - 6} ${y + 15} q6 -6 12 0`} fill="none" {...S} />
      {[-gap - 7, gap + 7].map(d => <ellipse key={d} cx={x + d} cy={y + 9} rx="4" ry="2.6" fill="#FF8A80" opacity="0.7" />)}
    </g>
  )
}

type Art = Exclude<TokenId, 'ternero' | 'ternera'>

const ART: Record<Art, JSX.Element> = {
  maiz: (
    <>
      <ellipse cx="50" cy="48" rx="23" ry="38" fill="#FFD43B" {...S} />
      <path d="M38 22h24M33 34h34M50 12v26" stroke="#E0A010" strokeWidth="2" fill="none" />
      <path d="M50 92C26 90 16 68 22 40c8 14 14 30 28 40z" fill="#3FA34D" {...S} />
      <path d="M50 92c24-2 34-24 28-52-8 14-14 30-28 40z" fill="#2F8B3E" {...S} />
      <Face y={52} gap={9} />
    </>
  ),
  cafe: (
    <>
      <ellipse cx="50" cy="56" rx="31" ry="34" fill="#9A6238" {...S} />
      <path d="M50 24c-9 10 9 17 0 25" fill="none" {...S} />
      <path className="tk-extra" style={{ transformOrigin: '50px 22px' }} d="M50 22c2-14 18-17 28-10-6 12-18 15-28 10z" fill="#3FA34D" {...S} />
      <Face y={60} />
    </>
  ),
  vaca: (
    <>
      <path d="M30 26c-8-4-9-13-6-18 4 7 9 9 14 10zM70 26c8-4 9-13 6-18-4 7-9 9-14 10z" fill="#C8A165" {...S} />
      <path className="tk-extra" style={{ transformOrigin: '28px 40px' }} d="M25 36C10 30 6 38 9 45c7 5 14 3 19-2z" fill="#B98A62" {...S} />
      <path className="tk-extra" style={{ transformOrigin: '72px 40px' }} d="M75 36c15-6 19 2 16 9-7 5-14 3-19-2z" fill="#B98A62" {...S} />
      <rect x="22" y="20" width="56" height="66" rx="27" fill="#F7F3EA" {...S} />
      <path d="M30 26c10-6 20-3 19 8s-14 14-22 7c-2-6-1-11 3-15z" fill="#4A3A34" />
      <ellipse cx="50" cy="73" rx="22" ry="14" fill="#F2A7B0" {...S} />
      <circle cx="42" cy="73" r="2.6" fill={INK} /><circle cx="58" cy="73" r="2.6" fill={INK} />
      <Eyes y={49} />
    </>
  ),
  tractor: (
    <>
      <rect x="27" y="12" width="40" height="34" rx="7" fill="#BFE6FF" {...S} />
      <path d="M72 46V26h7v20" fill="#555" {...S} />
      <rect x="14" y="40" width="72" height="34" rx="11" fill="#2E9B52" {...S} />
      <rect x="23" y="9" width="48" height="8" rx="4" fill="#F5C518" {...S} />
      <Face y={52} />
      {[23, 77].map(x => (
        <g key={x} className="tk-wheel" style={{ transformOrigin: `${x}px 78px` }}>
          <circle cx={x} cy="78" r="13" fill="#333" {...S} />
          <path d={`M${x - 9} 78h18M${x} 69v18`} stroke="#777" strokeWidth="3" />
          <circle cx={x} cy="78" r="5" fill="#F5C518" />
        </g>
      ))}
    </>
  ),
  // Mata de maíz en plena milpa: espiga dorada, hojas largas, elote y un ayote al pie
  milpa: (
    <>
      <g className="tk-extra" style={{ transformOrigin: '50px 20px' }} fill="none" strokeLinecap="round">
        {['M50 22V-9', 'M50 17Q43 3 33-3', 'M50 17Q57 3 67-3', 'M50 24Q39 13 27 12', 'M50 24Q61 13 73 12'].map(d => (
          <g key={d}>
            <path d={d} stroke={INK} strokeWidth="8" />
            <path d={d} stroke="#F2C230" strokeWidth="3.6" />
          </g>
        ))}
      </g>
      <g className="tk-extra" style={{ transformOrigin: '50px 60px' }}>
        <path d="M42 46C26 24 4 26-9 52c17-10 29-5 47 16zM58 46c16-22 38-20 51 6-17-10-29-5-47 16z" fill="#3E9B3A" {...S} />
        <path d="M42 68C26 57 10 63 4 80c13-7 25-3 38 8zM58 68c16-11 32-5 38 12-13-7-25-3-38 8z" fill="#52B043" {...S} />
      </g>
      <path d="M50 16c18 9 24 32 21 54-2 14-11 20-21 20s-19-6-21-20c-3-22 3-45 21-54z" fill="#8FD05A" {...S} />
      <path d="M50 19c-9 10-15 24-16 40M50 19c9 10 15 24 16 40" fill="none" stroke="#4E9A36" strokeWidth="2.5" strokeLinecap="round" />
      <g transform="rotate(32 73 38)">
        <ellipse cx="73" cy="37" rx="7.5" ry="14" fill="#FFD43B" {...S} />
        <path d="M70 29v16M76 29v16M67 34h12M66 41h14" stroke="#D99A0B" strokeWidth="1.4" fill="none" />
        <path d="M73 55c-11-2-13-14-9-23 1 9 5 13 9 16 4-3 8-7 9-16 4 9 2 21-9 23z" fill="#3FA34D" {...S} />
      </g>
      <Face y={55} gap={10} />
      <g>
        <ellipse cx="17" cy="95" rx="12" ry="8.5" fill="#F08C2E" {...S} />
        <path d="M17 87c-6 4-6 12 0 16M17 87c6 4 6 12 0 16" fill="none" stroke="#B8611A" strokeWidth="1.8" />
        <path d="M17 86q0-6 6-7" fill="none" stroke="#3E8E3A" strokeWidth="4" strokeLinecap="round" />
      </g>
    </>
  ),
  pez: (
    <>
      <path className="tk-extra" style={{ transformOrigin: '26px 52px' }} d="M26 52L6 32v40z" fill="#0E7FB8" {...S} />
      <path d="M38 28c6-16 26-18 32-4z" fill="#0E7FB8" {...S} />
      <ellipse cx="55" cy="54" rx="35" ry="29" fill="#43B6EE" {...S} />
      <path d="M36 36c-7 11-7 25 0 36" fill="none" stroke="#0E7FB8" strokeWidth="3" />
      <Face x={61} y={50} gap={10} />
    </>
  ),
  verduras: (
    <>
      <path d="M62 20c14-4 26 6 26 26s-8 40-20 40-16-18-16-36 0-28 10-30z" fill="#FFD43B" {...S} />
      <path className="tk-extra" style={{ transformOrigin: '68px 20px' }} d="M68 20c0-8 4-12 10-13" fill="none" stroke="#3E8E3A" strokeWidth="6" strokeLinecap="round" />
      <circle cx="42" cy="61" r="31" fill="#E8473B" {...S} />
      <path d="M42 34l-17-6 11 11-9 7 15-3 15 3-9-7 11-11z" fill="#3FA34D" {...S} />
      <Face x={42} y={63} />
    </>
  ),
  cerdo: (
    <>
      <path className="tk-extra" style={{ transformOrigin: '33px 28px' }} d="M26 34L16 8l27 14z" fill="#F48FA8" {...S} />
      <path className="tk-extra" style={{ transformOrigin: '67px 28px' }} d="M74 34L84 8 57 22z" fill="#F48FA8" {...S} />
      <ellipse cx="50" cy="55" rx="37" ry="34" fill="#FBB8C8" {...S} />
      <Eyes y={47} gap={15} />
      <ellipse cx="50" cy="64" rx="17" ry="12" fill="#F48FA8" {...S} />
      <ellipse cx="44" cy="64" rx="2.6" ry="4" fill={INK} /><ellipse cx="56" cy="64" rx="2.6" ry="4" fill={INK} />
      <path className="tk-smile" d="M43 81q7 5 14 0" fill="none" {...S} />
      <path className="tk-frown" d="M43 85q7-5 14 0" fill="none" {...S} />
    </>
  ),
}

// Hombros [izq, der, y], color de brazo y mano, y si tiene piernas.
const RIG: Record<Art, { l: number; r: number; y: number; arm: string; hand: string; legs: boolean }> = {
  maiz:     { l: 27, r: 73, y: 58, arm: '#3FA34D', hand: '#FFD43B', legs: true },
  cafe:     { l: 21, r: 79, y: 60, arm: '#9A6238', hand: '#C8925F', legs: true },
  vaca:     { l: 24, r: 76, y: 62, arm: '#F7F3EA', hand: '#4A3A34', legs: true },
  tractor:  { l: 15, r: 85, y: 52, arm: '#2E9B52', hand: '#F5C518', legs: false },
  milpa:    { l: 32, r: 68, y: 57, arm: '#3E9B3A', hand: '#8FD05A', legs: true },
  pez:      { l: 30, r: 82, y: 64, arm: '#0E7FB8', hand: '#43B6EE', legs: false },
  verduras: { l: 15, r: 85, y: 56, arm: '#3FA34D', hand: '#E8473B', legs: true },
  cerdo:    { l: 16, r: 84, y: 62, arm: '#FBB8C8', hand: '#F48FA8', legs: true },
}

function Arm({ x, y, side, arm, hand }: { x: number; y: number; side: -1 | 1; arm: string; hand: string }) {
  const d = `M${x} ${y}q${side * 13} 4 ${side * 13} 22`
  return (
    <g className={side < 0 ? 'tk-armL' : 'tk-armR'} style={{ transformOrigin: `${x}px ${y}px` }}>
      <path d={d} fill="none" stroke={INK} strokeWidth="11" strokeLinecap="round" />
      <path d={d} fill="none" stroke={arm} strokeWidth="6" strokeLinecap="round" />
      <circle cx={x + side * 13} cy={y + 23} r="6.5" fill={hand} {...S} />
    </g>
  )
}

const CSS = `
.tk svg,.tk g,.tk path{transform-box:view-box}
.tk-happy,.tk-brows,.tk-frown,.tk-tear{display:none}
.tk .tk-blink{transform-box:fill-box;transform-origin:center;animation:tk-blink 3.6s infinite}
.tk-all{transform-origin:50px 100px}
.tk-body{transform-origin:50px 92px;animation:tk-breathe 2s ease-in-out infinite}
.tk-armL{animation:tk-idleL 2s ease-in-out infinite}
.tk-armR{animation:tk-idleR 2s ease-in-out infinite}
.tk-extra{animation:tk-wiggle 2s ease-in-out infinite}
.tk-turn .tk-all{animation:tk-hop 1s infinite}
.tk-turn .tk-body{animation:tk-squash 1s infinite}
.tk-turn .tk-armL{animation:tk-up 1s ease-in-out infinite}
.tk-turn .tk-armR{animation:tk-waveR .33s ease-in-out infinite}
.tk-turn .tk-extra,.tk-party .tk-extra{animation:tk-flap .5s ease-in-out infinite}
.tk-turn .tk-wheel{animation:tk-spin 1s linear infinite}
.tk-party .tk-all{animation:tk-jump 1.333s infinite}
.tk-party .tk-body{animation:tk-squash 1.333s infinite}
.tk-party .tk-armL{animation:tk-cheerL 1.333s ease-in-out infinite}
.tk-party .tk-armR{animation:tk-cheerR 1.333s ease-in-out infinite}
.tk-party .tk-legL{animation:tk-kickL 1.333s ease-in-out infinite}
.tk-party .tk-legR{animation:tk-kickR 1.333s ease-in-out infinite}
.tk-party .tk-open{display:none}.tk-party .tk-happy{display:inline}
.tk-sad .tk-body{transform:translateY(4px) scale(1.03,.93);animation:tk-sigh 2.4s ease-in-out infinite}
.tk-sad .tk-armL{animation:none;transform:rotate(-10deg)}
.tk-sad .tk-armR{animation:none;transform:rotate(10deg)}
.tk-sad .tk-extra{animation:none;transform:rotate(9deg)}
.tk-sad .tk-smile{display:none}.tk-sad .tk-frown,.tk-sad .tk-brows,.tk-sad .tk-tear{display:inline}
.tk-sad .tk-tear{animation:tk-drop 1.2s ease-in infinite}
@keyframes tk-blink{0%,93%,100%{transform:scaleY(1)}96%{transform:scaleY(.1)}}
@keyframes tk-breathe{0%,100%{transform:scale(1,1)}50%{transform:scale(1.03,.96) rotate(1.5deg)}}
@keyframes tk-idleL{0%,100%{transform:rotate(0)}50%{transform:rotate(9deg)}}
@keyframes tk-idleR{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(-12deg)}}
@keyframes tk-wiggle{0%,70%,100%{transform:rotate(0)}78%{transform:rotate(7deg)}86%{transform:rotate(-5deg)}}
@keyframes tk-flap{0%,100%{transform:rotate(-8deg)}50%{transform:rotate(9deg)}}
@keyframes tk-hop{0%,15%,75%,100%{transform:translateY(0)}45%,55%{transform:translateY(-16px)}}
@keyframes tk-jump{0%,18%,75%,100%{transform:translateY(0)}45%,55%{transform:translateY(-27px)}}
@keyframes tk-squash{0%,50%,100%{transform:scale(1,1)}15%{transform:scale(1.1,.86)}28%{transform:scale(.93,1.09)}72%{transform:scale(.95,1.05)}82%{transform:scale(1.13,.84)}92%{transform:scale(.98,1.03)}}
@keyframes tk-up{0%,100%{transform:rotate(10deg)}50%{transform:rotate(55deg)}}
@keyframes tk-waveR{0%,100%{transform:rotate(-95deg)}50%{transform:rotate(-140deg)}}
@keyframes tk-cheerL{0%,100%{transform:rotate(8deg)}15%{transform:rotate(-8deg)}40%{transform:rotate(130deg)}52%{transform:rotate(112deg)}64%{transform:rotate(135deg)}88%{transform:rotate(10deg)}}
@keyframes tk-cheerR{0%,100%{transform:rotate(-8deg)}15%{transform:rotate(8deg)}43%{transform:rotate(-130deg)}55%{transform:rotate(-112deg)}67%{transform:rotate(-135deg)}91%{transform:rotate(-10deg)}}
@keyframes tk-kickL{0%,25%,75%,100%{transform:rotate(0)}50%{transform:rotate(24deg)}}
@keyframes tk-kickR{0%,25%,75%,100%{transform:rotate(0)}50%{transform:rotate(-24deg)}}
@keyframes tk-spin{to{transform:rotate(360deg)}}
@keyframes tk-sigh{50%{transform:translateY(5px) scale(1.04,.91)}}
@keyframes tk-drop{0%{transform:translateY(0);opacity:1}100%{transform:translateY(22px);opacity:0}}
@media (prefers-reduced-motion:reduce){.tk *{animation:none!important}}
`

interface Props { id: string; size?: number | string; mood?: Mood; hop?: boolean }

export function TokenIcon({ id, size = '1em', mood, hop }: Props) {
  const m: Mood = mood ?? (hop ? 'turn' : 'wait')
  const box = { display: 'inline-block', position: 'relative' as const, width: size, height: size, fontSize: 'inherit', verticalAlign: '-0.15em', lineHeight: 0 }

  if (id === 'ternero' || id === 'ternera') {
    const base = `${import.meta.env.BASE_URL}mascotas/${id}`
    return (
      <span style={box} aria-hidden="true">
        <picture>
          <source media="(prefers-reduced-motion: reduce)" srcSet={`${base}.png`} />
          <img src={`${base}-${m}.webp`} alt="" style={{ position: 'absolute', bottom: '-4%', left: '-12%', width: '124%', maxWidth: 'none' }} />
        </picture>
      </span>
    )
  }

  const key = (id in ART ? id : 'maiz') as Art
  const r = RIG[key]
  return (
    <span className={`tk tk-${m}`} style={box} aria-hidden="true">
      <svg viewBox="-14 -16 128 128" width="100%" height="100%" style={{ overflow: 'visible' }}>
        <style>{CSS}</style>
        <g className="tk-all">
          {r.legs && ([-1, 1] as const).map(k => (
            <g key={k} className={k < 0 ? 'tk-legL' : 'tk-legR'} style={{ transformOrigin: `${50 + k * 11}px 84px` }}>
              <path d={`M${50 + k * 11} 82v17`} stroke={INK} strokeWidth="9" strokeLinecap="round" />
              <ellipse cx={50 + k * 14} cy="101" rx="9" ry="5" fill={r.hand} {...S} />
            </g>
          ))}
          <g className="tk-body">
            <Arm x={r.l} y={r.y} side={-1} arm={r.arm} hand={r.hand} />
            <Arm x={r.r} y={r.y} side={1} arm={r.arm} hand={r.hand} />
            {ART[key]}
            <path className="tk-tear" d="M36 66q-6 9 0 11t0-11z" fill="#46A0EB" />
          </g>
        </g>
      </svg>
    </span>
  )
}
