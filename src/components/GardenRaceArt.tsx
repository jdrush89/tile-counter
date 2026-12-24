import type { ReactNode } from 'react'
import type { ObstacleKind } from '@/lib/garden-race'
import { dp } from './contest-shared'

export interface Frame {
  width: number
  height: number
  unit: number
  cam: number
}

// One tile of scenery, repeated along the screen and shifted by a fraction of the camera's travel.
export function Strip({ viewBox, meters, factor, frame, edge = 'top', offset = 0, vertical = false, across: wide, backdrop, children }: {
  viewBox: string; meters: number; factor: number; frame: Frame; edge?: 'top' | 'bottom'; offset?: number; vertical?: boolean; across?: number
  // Shows through the hairline gap that can open between two tiles when their size is not a whole number of pixels.
  backdrop?: string; children: ReactNode
}) {
  const [, , w, h] = viewBox.split(' ').map(Number)
  const size = meters * frame.unit
  const across = wide ?? (vertical ? size * w / h : size * h / w)
  const shift = ((frame.cam * factor * frame.unit) % size + size) % size
  const count = Math.ceil((vertical ? frame.height : frame.width) / size) + 1
  return <div className="race-strip" data-vertical={vertical || undefined}
    style={vertical ? { left: offset, width: across, height: size * count, bottom: 0, translate: `0 ${dp(shift)}px`, background: backdrop }
      : { [edge]: offset, height: across, width: size * count, translate: `${dp(-shift)}px 0` }}>
    {Array.from({ length: count }, (_, index) =>
      <svg key={index} viewBox={viewBox} preserveAspectRatio="none" style={vertical ? { height: size, width: across } : { width: size, height: across }}>{children}</svg>)}
  </div>
}

export const CLOUDS = <g fill="#fff" opacity=".92">
  {[[60, 44, 1], [210, 26, 0.7], [330, 52, 1.2], [470, 30, 0.8], [560, 60, 0.6]].map(([x, y, s]) =>
    <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx="0" cy="8" rx="38" ry="11" /><circle cx="-14" cy="0" r="13" /><circle cx="8" cy="-5" r="16" /><circle cx="24" cy="3" r="11" />
    </g>)}
</g>

export const HILLS = <>
  <path d="M0 40Q60 8 140 30T300 24T450 32T600 40V60H0Z" fill="#9ccfb0" />
  <path d="M0 50Q90 28 190 42T380 36T520 42T600 50V60H0Z" fill="#74bb8a" />
</>

export const TREES = <>
  {[[20, 1], [82, 0.8], [140, 1.1], [205, 0.9], [262, 1.15], [330, 0.85], [395, 1.05], [452, 1.2], [518, 0.9], [580, 1.1], [640, 0.85], [700, 1], [760, 0.9]].map(([x, s], index) =>
    <g key={x} transform={`translate(${x} 100) scale(${s})`}>
      <rect x="-3" y="-26" width="6" height="26" fill="#6a4529" />
      {index % 3 === 1
        ? <path d="M0 -92L-19 -52H-10L-26 -24H26L10 -52H19Z" fill="#2f7a4b" stroke="#1f5a37" strokeWidth="1.5" strokeLinejoin="round" />
        : <><circle cx="0" cy="-52" r="25" fill="#3f9657" stroke="#2a6e3e" strokeWidth="1.5" /><circle cx="-10" cy="-60" r="9" fill="#58b36d" opacity=".7" /></>}
    </g>)}
</>

export const FLOWERS = <>
  {[[30, 0], [90, 1], [150, 2], [220, 0], [300, 1], [372, 2], [440, 0], [520, 1], [580, 2]].map(([x, c]) =>
    <g key={x} transform={`translate(${x} 30)`}>
      <path d="M0 0V-13" stroke="#2f7d3b" strokeWidth="2" />
      <circle cx="0" cy="-15" r="3.6" fill={['#ff6f91', '#ffd84d', '#fff'][c]} /><circle cx="0" cy="-15" r="1.3" fill="#f08a24" />
    </g>)}
</>

// Obstacle artwork is drawn in twentieths of a metre so it scales with the stage.
export const ART_SIZE: Record<ObstacleKind, readonly [number, number]> = {
  log: [2.4, 1.2], rock: [2.2, 1.6], hurdle: [2, 1.5], branch: [2.8, 2.6], thorns: [3, 1.4], bees: [3.6, 3.6],
  fish: [3.2, 2.4], shark: [4.6, 2.2], whirlpool: [3.2, 4.4], rockslide: [3, 3], snowfall: [3, 3], drift: [3.4, 1.8],
}

const wing = (t: number, k: number) => 0.35 + 0.65 * Math.abs(Math.sin(t / 34 + k))

function Bees({ time, count = 11 }: { time: number; count?: number }) {
  return <>
    {Array.from({ length: count }, (_, k) => {
      const angle = time / 190 + k * 0.62
      const radius = 0.55 + 0.45 * Math.sin(k * 1.9 + time / 420)
      const x = 36 + Math.cos(angle) * radius * 22
      const y = 36 + Math.sin(angle * 1.3) * radius * 14
      return <g key={k} transform={`translate(${dp(x)} ${dp(y)}) scale(${Math.cos(angle) > 0 ? -1 : 1} 1)`}>
        <ellipse rx="3.6" ry="2.6" fill="#ffd22e" stroke="#2b2111" strokeWidth=".8" />
        <path d="M-1 -2.4V2.4M1.6 -2.2V2.2" stroke="#2b2111" strokeWidth="1.1" />
        <ellipse cx="0" cy="-3" rx="2.6" ry={dp(2.6 * wing(time, k))} fill="#fff" opacity=".85" />
      </g>
    })}
  </>
}

function Fish({ time, scatter }: { time: number; scatter: number }) {
  const colors = ['#ff9f43', '#ffd166', '#4dc3ff', '#ff6b81', '#7ee081', '#b79cff']
  return <>
    {colors.map((color, k) => {
      const dir = k % 2 ? 1 : -1
      const angle = time / 520 * dir + k * 1.05
      const x = 32 + Math.cos(angle) * (11 + (k % 3) * 4) * (1 + scatter * 1.6)
      const y = 24 + Math.sin(angle) * (6 + (k % 2) * 3) * (1 + scatter * 1.2)
      const face = -Math.sin(angle) * dir >= 0 ? 1 : -1
      return <g key={k} transform={`translate(${dp(x)} ${dp(y)}) scale(${face} 1)`} opacity={dp(1 - scatter * 0.45)}>
        <path d="M-5.5 0L-9.5 -3.4V3.4Z" fill={color} /><ellipse rx="5.2" ry="3" fill={color} stroke="#12445f" strokeWidth=".7" />
        <circle cx="2.4" cy="-.7" r=".9" fill="#12313f" /><path d="M-1 -2.4Q1 0 -1 2.4" stroke="#fff" strokeOpacity=".5" fill="none" strokeWidth=".7" />
      </g>
    })}
  </>
}

function Whirl({ time }: { time: number }) {
  return <>
    {Array.from({ length: 7 }, (_, k) => <ellipse key={k} cx={32 + Math.sin(time / 600 + k) * 1.4} cy={10 + k * 11} rx={dp(30 - k * 3.6)} ry={dp(5.2 - k * 0.45)}
      fill="#a5f0ff" fillOpacity={0.1 + k * 0.025} stroke="#e8feff" strokeOpacity={0.7} strokeWidth="1.5" strokeDasharray="9 7"
      strokeDashoffset={dp(-time * (0.03 + k * 0.006) * (k % 2 ? 1 : -1))} />)}
  </>
}

export interface ArtState {
  time: number
  // Milliseconds since the animal reached the obstacle, negative before it, and whether it was hit.
  age: number
  hit: boolean
  // How far a school of fish has scattered, in 0-1. Many animals pass the same school, so it is worked out from all of them.
  scatter?: number
}

export function ObstacleArt({ kind, state, width, height }: { kind: ObstacleKind; state: ArtState; width: number | string; height: number | string }) {
  const [w, h] = ART_SIZE[kind]
  const { time, age, hit } = state
  const fallen = hit && age > 0
  return <svg className="race-art" data-kind={kind} viewBox={`0 0 ${w * 20} ${h * 20}`} style={{ width, height }} aria-hidden="true">
    {kind === 'log' && <>
      <ellipse cx="24" cy="22.4" rx="22" ry="1.8" fill="#000" opacity=".16" />
      <rect x="4" y="3" width="40" height="19" rx="9" fill="#a0693a" stroke="#5e3a1c" strokeWidth="1.2" />
      <rect x="6" y="4.5" width="34" height="6" rx="3" fill="#c28f58" opacity=".6" />
      <ellipse cx="42" cy="12.5" rx="4.4" ry="9.5" fill="#dcae6d" stroke="#6e4222" strokeWidth="1" />
      <ellipse cx="42" cy="12.5" rx="2.2" ry="5.4" fill="none" stroke="#a46e3b" strokeWidth=".9" />
      <path d="M10 8h18M14 14h22M9 18h14" stroke="#6e4222" strokeWidth="1.1" strokeLinecap="round" opacity=".5" />
    </>}
    {kind === 'rock' && <>
      <ellipse cx="22" cy="31" rx="19" ry="1.6" fill="#000" opacity=".16" />
      <path d="M3 30Q1 15 11 9Q21 1 32 6Q43 12 41 30Z" fill="#8f98a3" stroke="#4f5864" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M10 15Q18 8 27 10" stroke="#cbd2da" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <path d="M28 20l5-4M14 23l6 3" stroke="#5f6874" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M4 29q6-6 12-2 6-5 11 2z" fill="#6aa35a" />
    </>}
    {kind === 'hurdle' && (fallen ? <>
      <rect x="2" y="23" width="36" height="5" rx="1" fill="#e0413f" stroke="#7a1f22" strokeWidth=".8" transform={`rotate(${dp(-6 * Math.min(1, age / 200))} 20 26)`} />
      <rect x="3" y="27" width="34" height="3" fill="#fff" stroke="#555" strokeWidth=".7" />
      <rect x="6" y="14" width="3.4" height="14" rx="1" fill="#f3f3f3" stroke="#555" strokeWidth=".8" transform="rotate(-24 8 28)" />
      <rect x="31" y="18" width="3.4" height="10" rx="1" fill="#f3f3f3" stroke="#555" strokeWidth=".8" transform="rotate(30 33 28)" />
    </> : <>
      <rect x="4" y="3" width="3.6" height="27" rx="1" fill="#f3f3f3" stroke="#555" strokeWidth=".8" />
      <rect x="32.4" y="3" width="3.6" height="27" rx="1" fill="#f3f3f3" stroke="#555" strokeWidth=".8" />
      <rect x="3" y="6" width="34" height="5.5" fill="#e0413f" stroke="#7a1f22" strokeWidth=".8" />
      <rect x="3" y="16" width="34" height="5.5" fill="#fff" stroke="#555" strokeWidth=".8" />
      <path d="M9 6v5.5M17 6v5.5M25 6v5.5M33 6v5.5M12 16v5.5M20 16v5.5M28 16v5.5" stroke="#fff" strokeWidth="2" opacity=".7" />
    </>)}
    {kind === 'branch' && <>
      <ellipse cx="28" cy="51" rx="26" ry="1.4" fill="#000" opacity=".16" />
      <path d="M7 52V15M49 52V15" stroke="#6a4a2d" strokeWidth="5" strokeLinecap="round" />
      <path d="M7 27L2 22M49 27L54 22" stroke="#6a4a2d" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M14 19v7M26 19v9M40 19v6" stroke="#5d9d46" strokeWidth="1.7" strokeLinecap="round" />
      <g transform={`rotate(${dp(hit && age > 0 ? Math.sin(age / 90) * 5 * Math.exp(-age / 500) : 0)} 28 13)`}>
        <rect x="1" y="6" width="54" height="13" rx="6.5" fill="#8f5d33" stroke="#593819" strokeWidth="1.2" />
        <rect x="4" y="8" width="46" height="3.5" rx="1.7" fill="#b98250" opacity=".7" />
        <ellipse cx="53" cy="12.5" rx="2.6" ry="6.2" fill="#dcae6d" stroke="#6e4222" strokeWidth=".9" />
        <path d="M10 7q-4-8 4-9 1 6-4 9ZM28 6q-2-8 6-8 0 6-6 8ZM42 7q-1-8 7-7-1 6-7 7Z" fill="#5d9d46" stroke="#3b6a2d" strokeWidth=".8" />
      </g>
    </>}
    {kind === 'thorns' && <>
      <ellipse cx="30" cy="26" rx="28" ry="1.8" fill="#000" opacity=".16" />
      <path d="M2 27Q0 12 10 14Q12 4 22 8Q30 0 38 8Q50 4 52 14Q60 14 58 27Z" fill="#3e6b3a" stroke="#254524" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M8 15l-5-6 8 3ZM17 10l-2-7 6 5ZM27 6l0-7 4 6ZM37 8l3-7 3 7ZM47 12l6-5 0 8ZM13 22l-6 0 5-4ZM32 18l2-6 3 6ZM50 21l6-1-4-5Z" fill="#e8e2c0" stroke="#7b7358" strokeWidth=".6" strokeLinejoin="round" />
      <circle cx="21" cy="19" r="2.1" fill="#d2364b" /><circle cx="41" cy="16" r="2.1" fill="#d2364b" /><circle cx="29" cy="23" r="2" fill="#d2364b" />
    </>}
    {kind === 'bees' && <Bees time={time} />}
    {kind === 'fish' && <Fish time={time} scatter={state.scatter ?? (hit ? Math.min(1, Math.max(0, age) / 450) : 0)} />}
    {kind === 'whirlpool' && <Whirl time={time} />}
    {kind === 'drift' && <>
      <ellipse cx="34" cy="34.5" rx="33" ry="1.6" fill="#7a8fb0" opacity=".25" />
      <path d="M1 35Q5 14 22 12Q32 3 46 12Q64 14 67 35Z" fill="#f7fbff" stroke="#b8c9e2" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M12 26Q24 20 38 24M30 15Q40 12 50 17" stroke="#c9d8ee" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </>}
  </svg>
}

// A shark faces left, towards the swimmers. It opens wide and lunges as each animal reaches it, and snaps hard when one runs into it.
export function SharkArt({ time, bite, snap, width, height }: { time: number; bite: number; snap: boolean; width: number | string; height: number | string }) {
  const wag = Math.sin(time / 170) * 9
  return <svg className="race-art" data-kind="shark" viewBox="0 0 92 44" style={{ width, height }} aria-hidden="true">
    <g transform={`rotate(${dp(wag)} 84 22)`}>
      <path d="M82 22L95 6Q92 18 93 22Q92 28 96 38Z" fill="#587791" stroke="#364f66" strokeWidth="1.2" strokeLinejoin="round" />
    </g>
    <path d="M2 23Q20 5 52 7Q80 9 88 22Q70 20 52 29Q22 35 2 23Z" fill="#7390a8" stroke="#364f66" strokeWidth="1.4" strokeLinejoin="round" />
    <path d="M7 25Q30 34 52 29Q70 22 87 22Q70 30 50 33Q24 39 7 25Z" fill="#eaf2f7" />
    <path d="M40 8L50 -2L60 9Z" fill="#587791" stroke="#364f66" strokeWidth="1.1" strokeLinejoin="round" />
    <path d="M44 30L36 42L54 31Z" fill="#587791" stroke="#364f66" strokeWidth="1.1" strokeLinejoin="round" />
    <g transform={`rotate(${dp(bite * 16)} 8 25)`}>
      <path d="M2 25Q8 30 22 29L20 33Q8 34 2 25Z" fill="#f3f7fa" stroke="#364f66" strokeWidth="1" />
      <path d="M5 26l1.4 4 1.6-3.4 1.8 3.4 1.6-3.2 2 3 1.4-2.8" fill="none" stroke="#364f66" strokeWidth=".8" />
    </g>
    <path d="M3 24Q10 22 22 22" stroke="#1b2e3e" strokeWidth="1.5" fill="none" strokeLinecap="round" />
    <circle cx="14" cy="16.5" r="2.2" fill="#12212d" /><circle cx="14.6" cy="15.8" r=".7" fill="#fff" />
    <path d="M30 14l1.6 7M34 14l1.6 7M38 14l1.6 7" stroke="#47627a" strokeWidth="1" strokeLinecap="round" />
    {snap && <path d="M0 24l9-4M0 20l8-2" stroke="#fff" strokeWidth="1.4" />}
  </svg>
}

const seeded = (seed: number) => {
  let state = seed
  return () => (state = (state * 16807) % 2147483647) / 2147483647
}

// A row of stalactites hanging from the top of a tile, or stalagmites rising from the bottom. Uneven widths keep the spikes from looking stamped out.
function ridge(seed: number, width: number, height: number, spikes: number, low: number, high: number, floor: boolean) {
  const random = seeded(seed)
  const widths = Array.from({ length: spikes }, () => 0.5 + random())
  const total = widths.reduce((sum, value) => sum + value, 0)
  const edge = floor ? height - 12 : 12
  let d = floor ? `M0 ${height}H${width}V${edge}` : `M0 0H${width}V${edge}`
  let right = width
  for (let index = spikes - 1; index >= 0; index--) {
    const step = widths[index] / total * width
    const left = right - step
    const size = low + random() ** 1.5 * (high - low)
    d += `L${dp(right)} ${edge}L${dp(left + step * (0.35 + random() * 0.3))} ${dp(edge + (floor ? -size : size))}L${dp(left)} ${edge}`
    right = left
  }
  return `${d}Z`
}

export const CAVE = {
  farTop: <path d={ridge(3, 800, 130, 15, 30, 105, false)} fill="#0a3a52" />,
  farBottom: <path d={ridge(5, 800, 130, 14, 24, 85, true)} fill="#0a3a52" />,
  nearTop: <>
    <path d={ridge(11, 800, 190, 9, 60, 160, false)} fill="#0e536c" />
    <path d={ridge(11, 800, 190, 9, 60, 160, false)} fill="none" stroke="#3aa0b5" strokeOpacity=".55" strokeWidth="3" strokeLinejoin="round" />
  </>,
  nearBottom: <>
    <path d={ridge(17, 800, 190, 10, 50, 140, true)} fill="#0e536c" />
    <path d={ridge(17, 800, 190, 10, 50, 140, true)} fill="none" stroke="#3aa0b5" strokeOpacity=".55" strokeWidth="3" strokeLinejoin="round" />
  </>,
  rays: <>
    <defs>
      <linearGradient id="cave-ray" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#d9fbff" stopOpacity=".32" /><stop offset="1" stopColor="#d9fbff" stopOpacity="0" />
      </linearGradient>
    </defs>
    <path d="M110 0H210L360 400H40ZM420 0H480L600 400H350ZM650 0H730L790 400H600Z" fill="url(#cave-ray)" />
  </>,
}

const crack = (x: number, y: number) => `M${x} ${y}l10 24-8 20 12 30-6 26`
export const WALL = <>
  <rect y="-10" width="400" height="340" fill="#857a72" />
  {[0, 1, 2, 3, 4, 5].map(band => {
    const y = band * 54 - 10
    return <path key={band} d={`M0 ${y}Q100 ${y - 9} 200 ${y + 5}T400 ${y}V${y + 54}Q300 ${y + 62} 200 ${y + 50}T0 ${y + 54}Z`} fill={band % 2 ? '#928780' : '#786d66'} />
  })}
  <path d={[crack(60, 8), crack(210, 70), crack(330, 20), crack(140, 190), crack(300, 210), crack(30, 250)].join('')} stroke="#4a413c" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
  {[[90, 120], [250, 30], [350, 160], [180, 260], [40, 190], [310, 290]].map(([x, y]) =>
    <ellipse key={`${x}${y}`} cx={x} cy={y} rx="14" ry="6" fill="#a59b93" opacity=".7" />)}
</>

export function SignBoard({ text, finish, width, height }: { text: string; finish?: boolean; width: number; height: number }) {
  return <svg className="race-art" viewBox="0 0 100 60" style={{ width, height }} aria-hidden="true">
    <path d="M12 22V60M88 22V60" stroke="#6a4a2d" strokeWidth="4" />
    <rect x="2" y="2" width="96" height="26" rx="3" fill={finish ? '#fff' : '#fff4c4'} stroke="#3a2a1a" strokeWidth="2" />
    {finish && <path d="M2 2h96v5H2zM2 23h96v5H2z" fill="url(#race-checker)" />}
    {finish && <defs><pattern id="race-checker" width="10" height="5" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="#111" /><rect x="5" width="5" height="5" fill="#fff" /></pattern></defs>}
    <text x="50" y="21" textAnchor="middle" fontSize="15" fontWeight="900" letterSpacing="1" fill={finish ? '#c0262d' : '#2a6d34'}>{text}</text>
  </svg>
}

export function SummitFlag({ width, height }: { width: number; height: number }) {
  return <svg className="race-art" viewBox="0 0 80 100" style={{ width, height }} aria-hidden="true">
    <path d="M18 100V4" stroke="#4a3a2a" strokeWidth="3.4" strokeLinecap="round" />
    <path d="M20 6H74L62 20L74 34H20Z" fill="#e0413f" stroke="#7a1f22" strokeWidth="1.8" strokeLinejoin="round" />
    <circle cx="18" cy="4" r="3.6" fill="#ffd447" stroke="#8a6a12" strokeWidth="1" />
    <text x="44" y="26" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fff">TOP</text>
  </svg>
}

const CROWD = ['#e0413f', '#3f72e0', '#f4b41a', '#35a862', '#b455d6', '#ff8a3d']
const SKIN = ['#f1c9a5', '#d9a273', '#a86f4b', '#f7d7b9', '#7a4d33']
const tier = (y: number, from: number, to: number, shift: number) => Array.from({ length: Math.floor((to - from) / 15) }, (_, k) => {
  const x = from + 8 + k * 15
  const up = (k * 7 + shift) % 11 === 0
  return <g key={`${y}-${k}`} transform={`translate(${x} ${y})`}>
    <rect x="-5" y="-1" width="10" height="9" rx="3" fill={CROWD[(k * 5 + shift) % 6]} />
    <circle cx="0" cy="-6" r="4.6" fill={SKIN[(k * 3 + shift) % 5]} />
    {up && <path d="M-5 1L-9 -10M5 1L9 -10" stroke={SKIN[(k * 3 + shift) % 5]} strokeWidth="2.6" strokeLinecap="round" />}
  </g>
})

export const STANDS = <>
  <path d="M96 110V18H564V110Z" fill="#6f7898" />
  <path d="M100 110V72H560V110Z" fill="#8d96b8" /><path d="M118 74V42H542V74Z" fill="#a3abc8" /><path d="M136 44V14H524V44Z" fill="#bcc3da" />
  <path d="M100 72H560M118 42H542M136 14H524" stroke="#5a6283" strokeWidth="2.4" />
  {tier(106, 104, 556, 0)}{tier(70, 122, 538, 3)}{tier(40, 140, 520, 5)}
  <path d="M86 14L574 14L560 2L100 2Z" fill="#e0413f" stroke="#8a1f24" strokeWidth="2" strokeLinejoin="round" />
  <path d="M130 2L120 14M190 2L180 14M250 2L240 14M310 2L300 14M370 2L360 14M430 2L420 14M490 2L480 14" stroke="#fff" strokeWidth="9" opacity=".9" />
  <path d="M650 110V30" stroke="#4a3a2a" strokeWidth="3" /><path d="M652 32H700L688 44L700 56H652Z" fill="#3f72e0" stroke="#1f3f8a" strokeWidth="1.6" strokeLinejoin="round" />
  <path d="M820 110V40" stroke="#4a3a2a" strokeWidth="3" /><path d="M822 42H866L856 52L866 62H822Z" fill="#f4b41a" stroke="#8a6a12" strokeWidth="1.6" strokeLinejoin="round" />
</>

export const FENCE = <>
  <path d="M0 8H200M0 20H200" stroke="#fff" strokeWidth="3.6" />
  <path d="M0 9.4H200M0 21.4H200" stroke="#0003" strokeWidth="1" />
  {[0, 50, 100, 150].map(x => <g key={x}>
    <rect x={x + 2} y="2" width="7" height="28" rx="1.5" fill="#fff" stroke="#b9c3d6" strokeWidth="1" />
  </g>)}
</>
