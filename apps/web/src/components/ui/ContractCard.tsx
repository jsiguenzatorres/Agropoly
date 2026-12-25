// La tarjeta de contrato con el diseño del juego de mesa del BFA (Diseño/Tarjetas): cabecera con
// relieve y el color de la agencia (gris para canales y servicios), CONTRATO, filas con la hoja BFA.
// Las cifras son las de las reglas digitales.

import { HOTEL_LEVEL, type BoardSpace } from '@agropoly/game-engine'

const NAVY = '#0E2F52'

interface Theme { base: string; light: string; dark: string; side: string; circle: string; ink: string }

const GREEN: Theme = { base: '#76A833', light: '#86B940', dark: '#33490F', side: '#42601A', circle: '#CADB00', ink: '#fff' }
const TEAL: Theme  = { base: '#00625A', light: '#0A7468', dark: '#00312D', side: '#004A43', circle: '#669033', ink: '#fff' }
const BLUE: Theme  = { base: '#00213F', light: '#0B3A62', dark: '#000F1F', side: '#001830', circle: '#0B4A72', ink: '#fff' }
const GREY: Theme  = { base: '#DDDDDD', light: '#E8E8E8', dark: '#999999', side: '#BBBBBB', circle: NAVY, ink: NAVY }

// Occidente en verde, centro en turquesa, oriente en azul (como Cara Sucia, Aguilares y Ciudad Barrios)
const REGION: Record<number, Theme> = { 0: GREEN, 1: GREEN, 2: TEAL, 3: TEAL, 4: BLUE, 5: BLUE, 6: TEAL, 7: TEAL }
const GROUP_STRIPE: Record<number, string> = {
  0: '#8B1A8B', 1: '#009FDF', 2: '#D6006E', 3: '#E8610C', 4: '#C0392B', 5: '#D4AC00', 6: '#00913A', 7: '#00297A',
}

function rows(space: BoardSpace): { label: string; value: string; level: number }[] {
  if (space.type === 'station') {
    return [0, 1, 2, 3].map(i => ({ label: `Con ${i + 1} ${i ? 'canales' : 'canal'}`, value: `ƒ${space.rents[i]}`, level: i }))
  }
  if (space.type === 'utility') {
    return [{ label: 'Con 1 servicio', value: 'dados × 4', level: 0 }, { label: 'Con los 2 servicios', value: 'dados × 10', level: 1 }]
  }
  return [
    { label: 'Renta sin mejoras', value: `ƒ${space.rents[0]}`, level: 0 },
    { label: 'Con el grupo completo', value: `ƒ${space.rents[0] * 2}`, level: -1 },
    ...[1, 2, 3, 4].map(i => ({ label: `${i} Punto${i > 1 ? 's' : ''} de Atención`, value: `ƒ${space.rents[i]}`, level: i })),
    { label: 'Centro de Servicio BFA', value: `ƒ${space.rents[5]}`, level: HOTEL_LEVEL },
  ]
}

export function isContract(space: BoardSpace): boolean {
  return space.type === 'prop' || space.type === 'station' || space.type === 'utility'
}

export function ContractCard({ space, width = 240, level }: { space: BoardSpace; width?: number; level?: number }) {
  if (!isContract(space)) return null
  const theme = space.type === 'prop' ? REGION[space.group] ?? GREEN : GREY
  const [first, ...rest] = space.name.split(' ')
  const heading = space.type === 'station' ? ['Canales', 'Electrónicos']
    : space.type === 'utility' ? ['Servicios', 'BFA']
    : [first, rest.join(' ')]
  const u = width / 240   // todo escala con el ancho

  return (
    <div data-testid="contract-card" className="bg-white text-left shrink-0 shadow-xl" style={{ width, color: NAVY, fontSize: 12 * u }}>
      <div
        className="flex flex-col items-center text-center"
        style={{
          background: theme.base, color: theme.ink, padding: `${10 * u}px ${8 * u}px`,
          borderStyle: 'solid', borderWidth: 6 * u,
          borderColor: `${theme.light} ${theme.side} ${theme.dark} ${theme.side}`,
        }}
      >
        <span className="rounded-full flex items-center justify-center" style={{ width: 34 * u, height: 34 * u, background: theme.circle }}>
          <AgencyIcon size={22 * u} />
        </span>
        <p className="uppercase font-extrabold leading-tight" style={{ fontSize: 15 * u, marginTop: 4 * u }}>
          {heading[0]}<br />{heading[1]}
        </p>
        {space.type !== 'prop' && <p style={{ fontSize: 10 * u }}>{space.name}</p>}
      </div>
      {space.type === 'prop' && <div style={{ height: 4 * u, background: GROUP_STRIPE[space.group] }} title="Color del grupo en el tablero" />}

      <div style={{ padding: `${8 * u}px ${14 * u}px ${10 * u}px` }}>
        <p className="flex justify-between font-extrabold border-b pb-1" style={{ borderColor: NAVY, fontSize: 14 * u }}>
          <span>CONTRATO</span><span>ƒ{space.price}</span>
        </p>
        <ul>
          {rows(space).map(r => (
            <li
              key={r.label}
              className="flex items-center justify-between gap-1 font-semibold rounded px-1"
              style={{ padding: `${2 * u}px ${2 * u}px`, background: level === r.level ? '#FFF1B8' : undefined }}
            >
              <span className="flex items-center gap-1">{r.label} <BfaLeaf size={10 * u} /></span>
              <span className="whitespace-nowrap">{r.value}</span>
            </li>
          ))}
        </ul>
        <p className="border-t text-center pt-1 mt-1 text-black" style={{ borderColor: NAVY, fontSize: 10 * u }}>
          {space.type === 'prop' ? `Cada mejora cuesta ƒ${space.hcost} y sube la renta.`
            : space.type === 'station' ? 'La renta sube con cada canal del mismo dueño.'
            : 'La renta depende de lo que marquen los dados.'}
        </p>
      </div>
    </div>
  )
}

/** La hoja del BFA: naranja arriba, verde abajo y la flecha blanca. */
export function BfaLeaf({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
      <path d="M0 10 A10 10 0 0 1 10 0 H20 L0 20 Z" fill="#F28C2A" />
      <path d="M20 0 V10 A10 10 0 0 1 10 20 H0 Z" fill="#8DC21F" />
      <path d="M4 16 Q9 8 15 5 M15 5 H9.5 M15 5 V10.5" stroke="#fff" strokeWidth="2" fill="none" />
    </svg>
  )
}

function AgencyIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.5" aria-hidden="true">
      <path d="M4 9h16v12H4zM3 9l1-4h16l1 4M7 13h4v4H7zM14 13h3v8h-3z" />
      <path d="M10 6.5c0-2 2-3.5 4-3.5 0 2-1.5 3.500-4 3.500z" />
    </svg>
  )
}
