import { memo, useEffect, useId, useState, type CSSProperties, type ReactNode } from 'react'
import { BALL_DROP_MS, ballDrop, type Holiday } from '@/lib/garden-holiday'
import { Glow } from './GardenFurniture'
import './GardenHoliday.css'

export const vars = (style: Record<string, string | number>) => style as CSSProperties
export const dp = (value: number) => Math.round(value * 100) / 100
// Steady pseudo-random numbers, so the sky looks the same every time it is drawn.
export const rnd = (index: number, salt: number) => {
  const x = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453
  return x - Math.floor(x)
}
export const between = (index: number, salt: number, [low, high]: readonly [number, number]) => low + rnd(index, salt) * (high - low)

type Shape = 'dot' | 'rect' | 'petal' | 'heart' | 'shamrock' | 'leaf' | 'bat'
export type Drift = {
  motion: 'fall' | 'rise' | 'fly' | 'blow'; shape: Shape; count: number; colors: readonly string[]
  size: readonly [number, number]; seconds: readonly [number, number]
}

const DRIFTS: Partial<Record<Holiday, Drift>> = {
  christmas: { motion: 'fall', shape: 'dot', count: 80, colors: ['#ffffff'], size: [0.25, 0.7], seconds: [9, 17] },
  newyear: { motion: 'fall', shape: 'rect', count: 36, colors: ['#ffd447', '#e8eef5', '#ff7aa8', '#4aa8ff', '#ff4b4b'], size: [0.45, 0.8], seconds: [6, 11] },
  valentine: { motion: 'rise', shape: 'heart', count: 20, colors: ['#ff4f7e', '#ff9bb8', '#e8353a', '#ffc2d4'], size: [0.9, 1.8], seconds: [9, 16] },
  stpatrick: { motion: 'fall', shape: 'shamrock', count: 20, colors: ['#3fc16a', '#2f9a4a', '#7be25a'], size: [1, 1.7], seconds: [10, 17] },
  easter: { motion: 'fall', shape: 'petal', count: 28, colors: ['#ffc2d4', '#fff', '#ffe27a', '#d9c2ff'], size: [0.5, 0.9], seconds: [9, 15] },
  halloween: { motion: 'fly', shape: 'bat', count: 6, colors: ['#1c1226', '#2d1b3d', '#1c1226'], size: [1.8, 3], seconds: [10, 18] },
  thanksgiving: { motion: 'fall', shape: 'leaf', count: 26, colors: ['#e8741a', '#c9421f', '#e8a024', '#a8581f'], size: [1, 1.6], seconds: [8, 14] },
}

const FIREWORKS: Partial<Record<Holiday, readonly string[]>> = {
  newyear: ['#ffd447', '#fff', '#ff7aa8', '#ffd447'],
  july4: ['#ff4b4b', '#fff', '#4a7bff', '#ff4b4b'],
}
const BURSTS = [[16, 20], [44, 11], [72, 26], [90, 12]] as const

function Particle({ shape }: { shape: Shape }) {
  switch (shape) {
    case 'heart': return <svg viewBox="0 0 24 24"><path d="M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6-8 11-8 11Z" /></svg>
    case 'leaf': return <svg viewBox="0 0 24 24"><path d="M12 1C5 6 3 15 12 23c9-8 7-17 0-22Z" /><path d="M12 6v17" stroke="#0005" strokeWidth="1.2" fill="none" /></svg>
    case 'bat': return <svg viewBox="0 0 40 20"><path d="M20 7Q14 0 5 2 9 6 3 13 9 10 12 15 16 11 20 15 24 11 28 15 31 10 37 13 31 6 35 2 26 0 20 7Z" /></svg>
    case 'shamrock': return <svg viewBox="0 0 24 24">
      <g transform="translate(12 12)">
        {[0, 120, 240].map(turn => <path key={turn} transform={`rotate(${turn})`} d="M0 0C-1-3-8-5-8-9-8-12-3-12 0-8 3-12 8-12 8-9 8-5 1-3 0 0Z" />)}
      </g>
      <path d="M12 12Q12 18 15 22" stroke="currentColor" strokeWidth="1.6" fill="none" />
    </svg>
    default: return <b data-shape={shape} />
  }
}

// Falling snow, rising hearts, flying bats and the like, drawn over the whole scene.
export const HolidayWeather = memo(function HolidayWeather({ holiday }: { holiday: Holiday }) {
  const drift = DRIFTS[holiday]
  return drift ? <Drifting drift={drift} /> : null
})

export const Drifting = memo(function Drifting({ drift }: { drift: Drift }) {
  const { motion, shape, count, colors, size, seconds } = drift
  return <div className="garden-weather" data-motion={motion} data-shape={shape} aria-hidden="true">
    {Array.from({ length: count }, (_, index) => {
      const duration = between(index, 3, seconds)
      return <i key={index} style={vars({
        '--x': `${dp(between(index, 1, [0, 100]))}%`,
        '--y': `${dp(between(index, 2, motion === 'fly' ? [6, 42] : motion === 'blow' ? [12, 88] : [0, 90]))}%`,
        '--size': `${dp(between(index, 4, size))}rem`,
        '--duration': `${dp(duration)}s`,
        '--delay': `${dp(-rnd(index, 5) * duration)}s`,
        '--drift': `${dp(between(index, 6, [-4, 4]))}rem`,
        '--sway': `${dp(between(index, 7, [1.6, 3.4]))}s`,
        '--color': colors[index % colors.length],
      })}>
        <Particle shape={shape} />
      </i>
    })}
  </div>
})

// Fireworks go off in the sky behind the hills.
export const HolidaySky = memo(function HolidaySky({ holiday }: { holiday: Holiday }) {
  const colors = FIREWORKS[holiday]
  if (!colors) return null
  return <div className="garden-fireworks" aria-hidden="true">
    {BURSTS.map(([x, y], index) => <b key={x} style={vars({ '--x': `${x}%`, '--y': `${y}%`, '--delay': `${dp(index * 1.8)}s`, '--color': colors[index % colors.length] })}>
      <svg viewBox="-50 -50 100 100">
        <g stroke="currentColor" strokeWidth="3" strokeLinecap="round" fill="none">
          {Array.from({ length: 12 }, (_, ray) => <path key={ray} transform={`rotate(${ray * 30})`} d="M0-18V-34" />)}
        </g>
        <g fill="currentColor">{Array.from({ length: 12 }, (_, dot) => <circle key={dot} transform={`rotate(${dot * 30 + 15}) translate(0 -40)`} r="2.4" />)}</g>
      </svg>
    </b>)}
  </div>
})

const RAINBOW = ['#ff4b4b', '#ff9a2e', '#ffd447', '#4cc16a', '#4aa8ff', '#5b62e8', '#a45be8']

// Behind the hills: a rainbow for St. Patrick's Day.
export const HolidayBackdrop = memo(function HolidayBackdrop({ holiday }: { holiday: Holiday }) {
  if (holiday === 'stpatrick') return (
    <svg className="garden-rainbow" viewBox="0 0 400 160" preserveAspectRatio="none" aria-hidden="true">
      {RAINBOW.map((color, index) =>
        <path key={color} d={`M${14 + index * 9} 160A${186 - index * 9} ${140 - index * 9} 0 0 1 ${386 - index * 9} 160`} stroke={color} strokeWidth="9.5" fill="none" />)}
    </svg>
  )
  return null
})

const LIGHTS: Record<Holiday, readonly string[]> = {
  christmas: ['#ff4b4b', '#ffd447', '#3fc16a', '#4aa8ff'],
  halloween: ['#ff8a1f', '#a064ff', '#ff8a1f', '#7be25a'],
  valentine: ['#ff4f7e', '#ff9bb8', '#e8353a', '#ffffff'],
  stpatrick: ['#3fc16a', '#ffd447', '#7be25a', '#ffffff'],
  easter: ['#ff9bb8', '#8fd3f0', '#ffe27a', '#c7a4ff'],
  july4: ['#ff4b4b', '#ffffff', '#4a7bff', '#ffffff'],
  thanksgiving: ['#ff8a1f', '#ffd447', '#d9532b', '#ffb347'],
  newyear: ['#ffd447', '#ffffff', '#ffd447', '#cfd8e3'],
}
type ForestTree = readonly [center: number, height: number]
// Two strands loop from tree to tree, one along the lower boughs and one higher up, each tied this far up its trees.
const STRANDS = [0.34, 0.58]

function strands(trees: readonly ForestTree[]) {
  return STRANDS.map(rise => {
    const knots = trees.map(([x, height]) => [x, 100 - height * rise] as const)
    const bulbs: [number, number][] = []
    const swags = knots.slice(1).map(([x1, y1], index) => {
      const [x0, y0] = knots[index]
      const cx = (x0 + x1) / 2
      const cy = 2 * (Math.max(y0, y1) + 7) - (y0 + y1) / 2
      for (let step = 1; step < 6; step++) {
        const t = step / 6, u = 1 - t
        bulbs.push([dp(u * u * x0 + 2 * u * t * cx + t * t * x1), dp(u * u * y0 + 2 * u * t * cy + t * t * y1)])
      }
      return `Q${dp(cx)} ${dp(cy)} ${x1} ${dp(y1)}`
    })
    return { wire: `M${knots[0][0]} ${dp(knots[0][1])}${swags.join('')}`, bulbs }
  })
}

// Strings of lights looped through the forest. The SVG covers the same box as the forest.
function Lights({ holiday, trees }: { holiday: Holiday; trees: readonly ForestTree[] }) {
  const lines = strands(trees)
  const bulbs = lines.flatMap(line => line.bulbs)
  return <svg className="garden-lights" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    {lines.map(({ wire }) => <path key={wire} className="garden-lights-wire" d={wire} vectorEffect="non-scaling-stroke" />)}
    {LIGHTS[holiday].map((color, group) => (
      <path key={group} className="garden-bulbs" style={vars({ '--bulb': color, '--delay': `${group * -0.45}s` })} vectorEffect="non-scaling-stroke"
        d={bulbs.filter((_, index) => index % 4 === group).map(([x, y]) => `M${x} ${y}h.01`).join('')} />
    ))}
  </svg>
}

type Star = { x: number; y: number; r: number }
const sparkle = ({ x, y, r }: Star) => `M${x} ${y - r}Q${x + 1} ${y - 1} ${x + r} ${y}Q${x + 1} ${y + 1} ${x} ${y + r}Q${x - 1} ${y + 1} ${x - r} ${y}Q${x - 1} ${y - 1} ${x} ${y - r}Z`

function Tree() {
  const id = useId()
  const lights: [number, number, string][] = [[40, 100, '#ffd447'], [70, 97, '#ff4b4b'], [50, 114, '#4aa8ff'], [66, 119, '#ff7aa8'], [30, 117, '#3fc16a'],
    [37, 74, '#ff4b4b'], [62, 70, '#ffd447'], [55, 84, '#4aa8ff'], [48, 48, '#ff7aa8'], [60, 40, '#ffd447'], [55, 26, '#4aa8ff']]
  return <svg viewBox="0 -10 110 166" aria-label="Christmas tree" role="img" strokeLinejoin="round" strokeLinecap="round">
    <Glow id={`${id}-glow`} cx={55} cy={80} rx={50} ry={62} color="#ffd447" />
    <rect x="47" y="124" width="16" height="24" rx="2" fill="#6b4528" stroke="#4d3122" strokeWidth="2" />
    <path d="M55 58L95 124Q55 134 15 124Z" fill="#1f7a3e" stroke="#14502a" strokeWidth="2.2" />
    <path d="M55 34L86 90Q55 98 24 90Z" fill="#278847" stroke="#14502a" strokeWidth="2.2" />
    <path d="M55 12L77 56Q55 62 33 56Z" fill="#2e9a52" stroke="#14502a" strokeWidth="2.2" />
    <g fill="#fff" stroke="#c6d4de" strokeWidth="1">
      <path d="M55 12L64 30Q60 35 55 31Q50 35 46 30Z" /><path d="M55 34L67.5 56Q61 62 55 57Q49 62 42.5 56Z" /><path d="M55 58L69.5 82Q62 89 55 83Q48 89 40.5 82Z" />
    </g>
    <path d="M23 104Q55 122 87 104M34 76Q55 90 76 76M41 46Q55 56 69 46" stroke="#f4d03f" strokeWidth="2.6" fill="none" />
    <g stroke="#00000033" strokeWidth="1">
      <circle cx="32" cy="112" r="4.6" fill="#d9443f" /><circle cx="78" cy="111" r="4.6" fill="#3f72e0" /><circle cx="55" cy="102" r="4.6" fill="#f4b41a" />
      <circle cx="44" cy="82" r="4.2" fill="#f4b41a" /><circle cx="67" cy="80" r="4.2" fill="#d9443f" /><circle cx="55" cy="44" r="3.8" fill="#3f72e0" />
    </g>
    {lights.map(([x, y, color], index) => <circle key={`${x}-${y}`} className="garden-twinkle" cx={x} cy={y} r="2.5" fill={color} style={{ animationDelay: `${index * -0.37}s` }} />)}
    <path d="M55-6 58.5 3l9.5.5-7.5 6 2.5 9.5-8.5-5.500-8.500 5.500 2.500-9.500-7.500-6 9.500-.5Z" fill="#ffd447" stroke="#b8860b" strokeWidth="1.6" />
    <rect x="6" y="134" width="24" height="18" rx="1.5" fill="#d9443f" stroke="#8e1f24" strokeWidth="1.5" />
    <path d="M15 134h6v18h-6zM6 141h24v4H6z" fill="#ffd447" /><path d="M18 134q-8-8-10-2 6 4 10 2Zm0 0q8-8 10-2-6 4-10 2Z" fill="#ffd447" stroke="#b8860b" strokeWidth="1" />
    <rect x="76" y="128" width="26" height="24" rx="1.5" fill="#3f72e0" stroke="#1d2f6b" strokeWidth="1.5" />
    <path d="M86 128h6v24h-6zM76 138h26v4H76z" fill="#fff" />
    <rect x="34" y="141" width="16" height="11" rx="1.5" fill="#35a862" stroke="#1d6b3c" strokeWidth="1.5" />
    <path d="M40 141h4v11h-4z" fill="#ffe08a" />
  </svg>
}

function Pumpkins() {
  const id = useId()
  const pumpkins = [[26, 58, 20, 16, 0.68], [68, 48, 32, 26, 1.05], [113, 56, 22, 18, 0.76]] as const
  return <svg viewBox="0 0 140 78" aria-label="Jack-o’-lanterns" role="img" strokeLinejoin="round" strokeLinecap="round">
    <path d="M46 34q-12-16-26-6M46 34q10-12 20-8" stroke="#3f8f3a" strokeWidth="2.4" fill="none" />
    <path d="M24 27q8-8 14-2-5 8-14 2Z" fill="#4fa24a" stroke="#2f6b34" strokeWidth="1" />
    {pumpkins.map(([cx, cy, rx, ry, scale]) => (
      <g key={cx}>
        <Glow id={`${id}-${cx}`} cx={cx} cy={cy} rx={rx * 1.5} ry={ry * 1.5} color="#ffb020" />
        <rect x={cx - 3} y={cy - ry - 7} width="6" height="10" rx="2" fill="#6b4528" stroke="#4d3122" strokeWidth="1.2" />
        <g stroke="#a84a0b" strokeWidth="1.8">
          <ellipse cx={cx - rx * 0.5} cy={cy} rx={rx * 0.55} ry={ry * 0.95} fill="#ee7d1c" />
          <ellipse cx={cx + rx * 0.5} cy={cy} rx={rx * 0.55} ry={ry * 0.95} fill="#ee7d1c" />
          <ellipse cx={cx} cy={cy} rx={rx * 0.6} ry={ry} fill="#f89a2c" />
        </g>
        <g transform={`translate(${cx} ${cy}) scale(${scale})`} className="garden-jack-face">
          <path d="M-15-8h10l-5 9ZM5-8h10l-5 9ZM0 3-3.500 8h7Z" />
          <path d="M-17 9Q0 26 17 9L13 8 9.500 14 5 9 0 15-5 9-9.500 14-13 8Z" />
        </g>
      </g>
    ))}
  </svg>
}

function Topiary() {
  const roses: [number, number, string][] = [[30, 34, '#ff7aa8'], [50, 28, '#e8353a'], [70, 34, '#ff9bb8'], [22, 52, '#e8353a'], [42, 46, '#ff9bb8'],
    [60, 48, '#ff7aa8'], [78, 52, '#e8353a'], [32, 66, '#ff9bb8'], [50, 64, '#ff7aa8'], [68, 66, '#e8353a'], [42, 78, '#e8353a'], [58, 78, '#ff9bb8'], [50, 90, '#ff7aa8']]
  return <svg viewBox="0 0 100 134" aria-label="Rose heart" role="img" strokeLinejoin="round" strokeLinecap="round">
    <path d="M30 112h40l-4 20H34Z" fill="#b5794a" stroke="#6b4528" strokeWidth="2.2" /><path d="M28 108h44v8H28Z" fill="#c98b58" stroke="#6b4528" strokeWidth="2.2" />
    <path d="M50 108V92" stroke="#6b4528" strokeWidth="5" />
    <path d="M50 98C18 74 4 52 12 32 20 14 42 16 50 34 58 16 80 14 88 32 96 52 82 74 50 98Z" fill="#3f9a4f" stroke="#256a35" strokeWidth="2.4" />
    {roses.map(([x, y, color]) => <g key={`${x}-${y}`}><circle cx={x} cy={y} r="6.5" fill={color} stroke="#00000033" strokeWidth="1" /><circle cx={x} cy={y} r="2.8" fill="#00000026" /><path d={`M${x - 3} ${y}q3-4 6 0`} stroke="#fff" strokeOpacity=".5" fill="none" strokeWidth="1.2" /></g>)}
    <path d="M82 22q8-6 14 0-6 6-14 0ZM84 24l-8 8" fill="#ff7aa8" stroke="#b8406a" strokeWidth="1.2" />
  </svg>
}

function Scarecrow() {
  return <svg viewBox="0 0 120 150" aria-label="Scarecrow" role="img" strokeLinejoin="round" strokeLinecap="round">
    <path d="M60 40V148" stroke="#6b4528" strokeWidth="6" /><path d="M10 62 110 56" stroke="#6b4528" strokeWidth="6" />
    <path d="M44 86v38M76 86v38" stroke="#3f6fb8" strokeWidth="14" /><path d="M44 112q-2 12 4 14" stroke="#e8c24a" strokeWidth="3" fill="none" />
    <path d="M38 54 82 52 86 92H34Z" fill="#c9421f" stroke="#7d2e22" strokeWidth="2" />
    <path d="M46 56v34M58 55v36M70 54v37M36 66h48M35 78h50" stroke="#8e1f24" strokeWidth="1.6" opacity=".7" />
    <rect x="46" y="64" width="12" height="12" fill="#e8c24a" stroke="#a8842a" strokeWidth="1.2" />
    <path d="M10 62l-8-6M10 62l-9 2M10 62l-7 8M110 56l8-6M110 56l9 3M110 56l7 9" stroke="#e8c24a" strokeWidth="3" />
    <path d="M44 28 36 18M52 24l-4-10M68 24l4-10M76 28l8-10" stroke="#e8c24a" strokeWidth="3" />
    <circle cx="60" cy="36" r="17" fill="#e6c78a" stroke="#a8842a" strokeWidth="2" />
    <path d="M50 31l5 5m0-5-5 5M65 31l5 5m0-5-5 5M50 44q10 6 20 0" stroke="#4d3122" strokeWidth="2" fill="none" />
    <path d="M38 24q22-8 44 0 4 4-2 6-20-6-40 0-4-2-2-6Z" fill="#6b4528" stroke="#3d2818" strokeWidth="2" />
    <path d="M46 24q14-26 28 0Z" fill="#7a5038" stroke="#3d2818" strokeWidth="2" />
    <circle cx="74" cy="22" r="5" fill="#ffd447" stroke="#b8860b" strokeWidth="1.2" />
    <g fill="#26262e"><ellipse cx="104" cy="50" rx="7" ry="5" /><path d="M110 48l7 1-6 3Z" /><path d="M98 52l-7 4" stroke="#26262e" strokeWidth="2" /></g>
    <g stroke="#00000033" strokeWidth="1"><circle cx="30" cy="142" r="8" fill="#f08a24" /><circle cx="90" cy="144" r="6" fill="#ee7d1c" /></g>
  </svg>
}

function Banner() {
  const id = useId()
  const stars: Star[] = [{ x: 24, y: 36, r: 4 }, { x: 196, y: 36, r: 4 }, { x: 46, y: 56, r: 3 }, { x: 174, y: 56, r: 3 }]
  return <svg viewBox="0 0 220 96" aria-label="Happy New Year banner" role="img" strokeLinejoin="round" strokeLinecap="round">
    <rect x="5" y="12" width="7" height="84" rx="2" fill="#8a5a36" stroke="#4d3122" strokeWidth="1.5" /><rect x="208" y="12" width="7" height="84" rx="2" fill="#8a5a36" stroke="#4d3122" strokeWidth="1.5" />
    <circle cx="8.500" cy="10" r="4.500" fill="#f4b41a" stroke="#8a6a10" strokeWidth="1" /><circle cx="211.500" cy="10" r="4.500" fill="#f4b41a" stroke="#8a6a10" strokeWidth="1" />
    <path d="M12 18Q110 32 208 18V60Q110 74 12 60Z" fill="#26307a" stroke="#141a4a" strokeWidth="2" />
    <path id={`${id}-text`} d="M26 45Q110 58 194 45" fill="none" />
    <text fontSize="17" fontWeight="800" fill="#ffd447" textAnchor="middle" letterSpacing=".5"><textPath href={`#${id}-text`} startOffset="50%">HAPPY NEW YEAR</textPath></text>
    <g className="garden-sparkle" fill="#fff">{stars.map(star => <path key={star.x} d={sparkle(star)} />)}</g>
    <path d="M8 12q-8 14 2 26t-4 24M212 12q8 14-2 26t4 24" stroke="#ff7aa8" strokeWidth="2.5" fill="none" /><path d="M8 14q10 10 4 22t6 22M212 14q-10 10-4 22t-6 22" stroke="#4aa8ff" strokeWidth="2.5" fill="none" />
  </svg>
}

const EGGS = ['#ff9bb8', '#8fd3f0', '#ffe27a', '#c7a4ff', '#9be57a', '#ffb98a']
const SCATTER_AT = Array.from({ length: 16 }, (_, index) => ({
  left: dp(8 + index * 20.5 + rnd(index, 9) * 10), depth: dp(0.1 + rnd(index, 10) * 0.8), turn: dp(between(index, 11, [-22, 22])),
}))

function Scatter({ holiday }: { holiday: 'easter' | 'july4' }) {
  return <div className="garden-scatter" aria-hidden="true">
    {SCATTER_AT.map(({ left, depth, turn }, index) => (
      <i key={left} data-holiday={holiday} style={vars({ left: `calc(${left}cqw + var(--garden-gate-room))`, '--depth': depth, rotate: `${turn}deg` })}>
        {holiday === 'easter' ? (
          <svg viewBox="0 0 20 26"><path d="M10 1C4 1 1 12 1 17a9 9 0 0 0 18 0C19 12 16 1 10 1Z" fill={EGGS[index % EGGS.length]} stroke="#00000033" strokeWidth="1" />
            {index % 3 === 0 ? <path d="M2 15q4 3 8 0t8 0M3 20q4 3 7 0t7 0" stroke="#fff" strokeWidth="1.8" fill="none" opacity=".85" />
              : index % 3 === 1 ? <path d="M10 8v16M5 12v9M15 12v9" stroke="#fff" strokeWidth="1.8" opacity=".8" />
              : <g fill="#fff" opacity=".85"><circle cx="7" cy="14" r="1.8" /><circle cx="13" cy="17" r="1.8" /><circle cx="9" cy="21" r="1.6" /></g>}
          </svg>
        ) : (
          <svg viewBox="0 0 24 34">
            <path d="M5 4V34" stroke="#b9bfd0" strokeWidth="1.8" strokeLinecap="round" /><circle cx="5" cy="3" r="1.6" fill="#f4b41a" />
            <clipPath id={`flag-${index}`}><path d="M6 4Q12 2 14 4T22 4V17Q16 19 14 17T6 17Z" /></clipPath>
            <g clipPath={`url(#flag-${index})`}>
              <rect x="6" y="2" width="17" height="17" fill="#fff" />
              {[0, 2, 4].map(row => <rect key={row} x="6" y={3 + row * 3.4} width="17" height="3.4" fill="#d9443f" />)}
              <rect x="6" y="2" width="8" height="8.500" fill="#2f4aa8" />
            </g>
          </svg>
        )}
      </i>
    ))}
  </div>
}

// An enormous ball on a lattice tower in the middle of the Garden, like the one in Times Square. Units are the
// tower's viewBox: the ball's crystal facets are a triangular lattice clipped to the ball, with lights at some corners.
const CX = 110
const BALL_Y = 94
const BALL_R = 70
const BALL_FALL = 202
const FACET = 18
const FACET_H = FACET * Math.sqrt(3) / 2
const BALL_FACETS = [
  ...Array.from({ length: 11 }, (_, row) => `M${CX - 80} ${dp(BALL_Y + (row - 5) * FACET_H)}H${CX + 80}`),
  ...Array.from({ length: 15 }, (_, step) => {
    const x = CX + (step - 7) * FACET
    return `M${dp(x - 47)} ${BALL_Y + 81}L${dp(x + 47)} ${BALL_Y - 81}M${dp(x + 47)} ${BALL_Y + 81}L${dp(x - 47)} ${BALL_Y - 81}`
  }),
].join('')
const BALL_LIGHTS = Array.from({ length: 9 }, (_, row) => Array.from({ length: 10 }, (_, column) => ({
  x: dp(CX + (column - 4.5 + (row % 2) * 0.5) * FACET), y: dp(BALL_Y + (row - 4) * FACET_H),
}))).flat().filter(({ x, y }) => Math.hypot(x - CX, y - BALL_Y) < BALL_R - 7)
const BALL_COLORS = ['#ffd447', '#ff7aa8', '#4aa8ff', '#b48cff', '#7be2a0', '#ffffff']
const MAST_BRACES = Array.from({ length: 28 }, (_, step) => `${step % 2 ? 'L103' : 'L117'} ${30 + (step + 1) * 12}`).join('')

// The ball slides down over the last minute before midnight Eastern time, counting down the final ten seconds on its
// face, then the year beneath it lights up.
export function NewYearBall() {
  const id = useId()
  const [now, setNow] = useState(Date.now)
  const { year, midnight, progress } = ballDrop(now)
  useEffect(() => {
    if (progress === 1) return
    const wait = midnight - BALL_DROP_MS - Date.now()
    if (wait > 0) {
      // Checks in every minute, since timers can oversleep while the device does.
      const timer = window.setTimeout(() => setNow(Date.now()), Math.min(wait, 60_000))
      return () => window.clearTimeout(timer)
    }
    const frame = requestAnimationFrame(() => setNow(Date.now()))
    return () => cancelAnimationFrame(frame)
  }, [now, midnight, progress])
  const seconds = Math.ceil((midnight - now) / 1000)
  const dropped = progress === 1
  const cheering = dropped && now - midnight < 60_000
  return <div className="garden-ball-drop" data-dropped={dropped} aria-hidden="true">
    {cheering && <b className="garden-ball-cheer">Happy New Year!</b>}
    <svg viewBox="0 0 220 560" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <radialGradient id={`${id}-glass`} cx=".38" cy=".32" r=".78">
          <stop offset="0" stopColor="#ffffff" /><stop offset=".35" stopColor="#dcefff" /><stop offset=".75" stopColor="#93b4f0" /><stop offset="1" stopColor="#5f6fd0" />
        </radialGradient>
        <clipPath id={`${id}-ball`}><circle cx={CX} cy={BALL_Y} r={BALL_R} /></clipPath>
      </defs>
      <g className="garden-ball-mast" fill="none">
        <path d="M103 24V370M117 24V370M110 24V10M98 24h24" strokeWidth="3.5" />
        <path d={`M103 30${MAST_BRACES}`} strokeWidth="1.6" />
        <path d="M96 424L52 560M124 424L168 560" strokeWidth="6" />
        <path d="M81 470H139M67 515H153M96 424L139 470M124 424L81 470M81 470L153 515M139 470L67 515M67 515L168 560M153 515L52 560" strokeWidth="2.2" />
      </g>
      <circle className="garden-ball-beacon" cx={CX} cy="7" r="4" />
      <g className="garden-ball-sign">
        <rect x="6" y="370" width="208" height="54" rx="5" />
        <text x={CX} y="414" textAnchor="middle" fontSize="52" fontWeight="900" letterSpacing="1.5">{year}</text>
      </g>
      <g className="garden-ball" style={vars({ translate: `0 ${dp(progress * BALL_FALL)}px` })}>
        {cheering && <g className="garden-ball-burst">
          {Array.from({ length: 12 }, (_, ray) => <path key={ray} transform={`rotate(${ray * 30} ${CX} ${BALL_Y})`} d={`M${CX} ${BALL_Y - BALL_R - 10}V${BALL_Y - BALL_R - 34}`} />)}
        </g>}
        <circle cx={CX} cy={BALL_Y} r={BALL_R} fill={`url(#${id}-glass)`} />
        <g clipPath={`url(#${id}-ball)`}>
          <path className="garden-ball-facets" d={BALL_FACETS} />
          {BALL_LIGHTS.map(({ x, y }, index) => <circle key={`${x}-${y}`} className="garden-ball-light" cx={x} cy={y} r="4"
            style={vars({ '--color': BALL_COLORS[index % BALL_COLORS.length], '--delay': `${dp(-rnd(index, 21) * 2.4)}s` })} />)}
          <ellipse cx={CX - 24} cy={BALL_Y - 32} rx="26" ry="14" fill="#fff" opacity=".55" transform={`rotate(-30 ${CX - 24} ${BALL_Y - 32})`} />
        </g>
        <circle cx={CX} cy={BALL_Y} r={BALL_R} fill="none" stroke="#4b58b0" strokeWidth="2.5" />
        {!dropped && progress > 0 && seconds <= 10 && <text key={seconds} className="garden-ball-count" x={CX} y={BALL_Y + 23}
          textAnchor="middle" fontSize="66" fontWeight="900">{seconds}</text>}
      </g>
    </svg>
  </div>
}

const CENTERPIECE: Partial<Record<Holiday, ReactNode>> = {
  christmas: <div className="garden-holiday-piece garden-holiday-tree"><Tree /></div>,
  halloween: <div className="garden-holiday-piece garden-holiday-pumpkins"><Pumpkins /></div>,
  valentine: <div className="garden-holiday-piece garden-holiday-topiary"><Topiary /></div>,
  thanksgiving: <div className="garden-holiday-piece garden-holiday-scarecrow"><Scarecrow /></div>,
  newyear: <div className="garden-holiday-piece garden-holiday-banner"><Banner /></div>,
  easter: <Scatter holiday="easter" />,
  july4: <Scatter holiday="july4" />,
}

// What each season adds for free: lights in the forest and a centerpiece at its edge.
export const HolidayScenery = memo(function HolidayScenery({ holiday, trees }: { holiday: Holiday; trees: readonly ForestTree[] }) {
  return <>
    <Lights holiday={holiday} trees={trees} />
    {CENTERPIECE[holiday]}
  </>
})
