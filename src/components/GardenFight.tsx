import { memo, useMemo, type CSSProperties } from 'react'
import {
  ARENA, BELL_MS, createFight, FIGHT_STEP_MS, hurtPose, isFightMove, movePose, project,
  type Fight, type FighterFrame, type FightMove, type RingSide,
} from '@/lib/garden-fight'
import { standings, type Competition } from '@/lib/garden-game'
import type { GardenRestPose, RenderAnimal } from './Garden'
import './GardenFight.css'

type Point = readonly [number, number]
type Edge = { side: RingSide; from: Point; to: Point; push: Point }

const GLOVES = ['#f4b41a', '#e0413f', '#3f72e0', '#35a862'] as const
const EDGES = ['#8f5d00', '#7d1b20', '#1b3a85', '#18613a'] as const
const WORDS: Record<FightMove, string> = { jab: 'POW!', slam: 'BAM!', haymaker: 'WHAM!' }
const ROPES = [
  { height: 0.3, color: '#f7f3ea' },
  { height: 0.53, color: '#ee4b52' },
  { height: 0.76, color: '#4f82ee' },
] as const
const RING_UNIT = 27
const POST_HEIGHT = 0.86
const BURST_MS = 460
const KNOCKOUT_BURST_MS = 760
const BACK_EDGES: Edge[] = [
  { side: 'back', from: [-1, -1], to: [1, -1], push: [0, -1] },
  { side: 'left', from: [-1, -1], to: [-1, 1], push: [-1, 0] },
  { side: 'right', from: [1, -1], to: [1, 1], push: [1, 0] },
]
const FRONT_EDGES: Edge[] = [{ side: 'front', from: [-1, 1], to: [1, 1], push: [0, 1] }]
const STAR = Array.from({ length: 20 }, (_, i) => {
  const radius = i % 2 ? 30 : i % 4 ? 48 : 42
  const angle = i * Math.PI / 10
  return `${Math.round(Math.cos(angle) * radius * 10) / 10},${Math.round(Math.sin(angle) * radius * 10) / 10}`
}).join(' ')

const dp = (value: number) => Math.round(value * 100) / 100
const lerp = (a: number, b: number, mix: number) => a + (b - a) * mix
const vars = (style: Record<string, string | number>) => style as CSSProperties
const pulse = (age: number, length: number) => age >= 0 && age < length ? Math.sin(Math.PI * age / length) : 0
const points = (list: readonly { x: number; y: number }[]) => list.map(point => `${dp(point.x)},${dp(point.y)}`).join(' ')

function sample(fight: Fight, elapsed: number): FighterFrame[] {
  const position = elapsed / FIGHT_STEP_MS
  const index = Math.min(Math.floor(position), fight.frames.length - 1)
  const next = fight.frames[Math.min(index + 1, fight.frames.length - 1)]
  const mix = position - index
  return fight.frames[index].map((now, fighter) => {
    const later = next[fighter]
    if (later.action !== now.action) return now
    return {
      ...now,
      x: lerp(now.x, later.x, mix), z: lerp(now.z, later.z, mix), lift: lerp(now.lift, later.lift, mix),
      spin: lerp(now.spin, later.spin, mix), walked: lerp(now.walked, later.walked, mix),
      progress: lerp(now.progress, later.progress, mix),
    }
  })
}

function wobble(fight: Fight, side: RingSide, elapsed: number) {
  let total = 0
  for (const shake of fight.shakes) {
    const age = elapsed - shake.at
    if (shake.side === side && age >= 0 && age < 900) total += Math.exp(-age / 230) * Math.sin(age / 42) * 1.6
  }
  return total
}

const Sprite = memo(function Sprite({ render, animalId, phase, pose, paletteId }: {
  render: RenderAnimal; animalId: number; phase: number; pose?: GardenRestPose; paletteId?: number
}) {
  return <>{render(animalId, phase, pose, paletteId)}</>
})

const [BACK_LEFT, BACK_RIGHT, FRONT_RIGHT, FRONT_LEFT] = [project(-1, -1), project(1, -1), project(1, 1), project(-1, 1)]
const SKIRT = 3.5 * FRONT_RIGHT.scale

function Post({ x, z, pad }: { x: -1 | 1; z: -1 | 1; pad: string }) {
  const { x: left, y, scale } = project(x, z)
  const height = POST_HEIGHT * RING_UNIT * scale
  const width = 2.3 * scale
  return <g strokeWidth={dp(0.3 * scale)} stroke="#2b3050">
    <rect x={dp(left - width / 2)} y={dp(y - height)} width={dp(width)} height={dp(height)} rx={dp(width / 3)} fill="#bcc4d6" />
    <rect x={dp(left - width / 2 - 0.25)} y={dp(y - 0.8 * RING_UNIT * scale)} width={dp(width + 0.5)} height={dp(0.58 * RING_UNIT * scale)}
      rx={dp(width / 3)} fill={pad} />
  </g>
}

const ring = (radius: number, steps: number) => points(Array.from({ length: steps }, (_, i) => {
  const angle = 2 * Math.PI * i / steps
  return project(radius * Math.cos(angle), radius * Math.sin(angle))
}))

const BACKDROP = <>
  <defs>
    <linearGradient id="fight-wall" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#120c30" /><stop offset="1" stopColor="#3b2b69" />
    </linearGradient>
    <linearGradient id="fight-floor" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#3a477c" /><stop offset="1" stopColor="#1b2247" />
    </linearGradient>
    <radialGradient id="fight-glow" cx=".5" cy=".5" r=".5">
      <stop offset="0" stopColor="#fff2b0" stopOpacity=".42" /><stop offset="1" stopColor="#fff2b0" stopOpacity="0" />
    </radialGradient>
    <pattern id="fight-crowd-far" width="5.4" height="4.6" patternUnits="userSpaceOnUse">
      <circle cx="1.5" cy="1.7" r="1.15" fill="#8b72c9" /><path d="M0 4.6Q1.5 2.3 3 4.6Z" fill="#8b72c9" />
      <circle cx="4.1" cy="2.1" r="1.1" fill="#d0809f" /><path d="M2.7 4.6Q4.1 2.6 5.4 4.6Z" fill="#d0809f" />
    </pattern>
    <pattern id="fight-crowd-mid" width="7" height="5.6" patternUnits="userSpaceOnUse">
      <circle cx="1.9" cy="2" r="1.5" fill="#6a56ac" /><path d="M0 5.6Q1.9 2.7 3.8 5.6Z" fill="#6a56ac" />
      <circle cx="5.3" cy="2.5" r="1.4" fill="#e1a85f" /><path d="M3.5 5.6Q5.3 3.2 7 5.6Z" fill="#e1a85f" />
    </pattern>
    <pattern id="fight-crowd-near" width="8.8" height="6.6" patternUnits="userSpaceOnUse">
      <circle cx="2.4" cy="2.5" r="1.9" fill="#4a3d86" /><path d="M0 6.6Q2.4 3.3 4.8 6.6Z" fill="#4a3d86" />
      <circle cx="6.6" cy="3" r="1.8" fill="#59a0c6" /><path d="M4.4 6.6Q6.6 3.8 8.8 6.6Z" fill="#59a0c6" />
    </pattern>
  </defs>
  <rect width="100" height="30" fill="url(#fight-wall)" />
  <path d="M22 0h8l16 30H12ZM70 0h8l10 30H60Z" fill="#fff" opacity=".05" />
</>

const FLOOR = <>
  <rect y="27.4" width="100" height="51" fill="url(#fight-floor)" />
  <rect y="27.4" width="100" height="1.1" fill="#0e0a24" />
  <path d="M0 33H100M0 39.5H100M0 48H100M0 60H100M0 76H100" stroke="#fff" strokeOpacity=".06" fill="none" strokeWidth=".35" />
  <ellipse cx="50" cy="52" rx="52" ry="26" fill="url(#fight-glow)" />
</>

const RING_BASE = <>
  <defs>
    <linearGradient id="fight-canvas" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#8b97c4" /><stop offset="1" stopColor="#5e6ca3" />
    </linearGradient>
    <linearGradient id="fight-skirt" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#b53a54" /><stop offset="1" stopColor="#6e1f36" />
    </linearGradient>
  </defs>
  <polygon points={points([FRONT_LEFT, FRONT_RIGHT, { x: FRONT_RIGHT.x, y: FRONT_RIGHT.y + SKIRT }, { x: FRONT_LEFT.x, y: FRONT_LEFT.y + SKIRT }])}
    fill="url(#fight-skirt)" />
  <path d={`M${dp(FRONT_LEFT.x)} ${dp(FRONT_LEFT.y + SKIRT * 0.42)}H${dp(FRONT_RIGHT.x)}`} stroke="#f6d27a" strokeWidth=".7" />
  <polygon points={points([BACK_LEFT, BACK_RIGHT, FRONT_RIGHT, FRONT_LEFT])} fill="url(#fight-canvas)" stroke="#dfe5ff" strokeWidth=".5" />
  <g fill="none" stroke="#fff" strokeOpacity=".2" strokeWidth=".3">
    {[-0.5, 0, 0.5].map(value => <path key={value}
      d={`M${dp(project(value, -1).x)} ${dp(project(value, -1).y)}L${dp(project(value, 1).x)} ${dp(project(value, 1).y)}`} />)}
    {[-0.5, 0, 0.5].map(value => <path key={value}
      d={`M${dp(project(-1, value).x)} ${dp(project(-1, value).y)}L${dp(project(1, value).x)} ${dp(project(1, value).y)}`} />)}
    <polygon points={ring(0.46, 36)} strokeOpacity=".4" strokeWidth=".6" />
    <polygon points={ring(0.34, 36)} strokeOpacity=".25" />
  </g>
  <Post x={-1} z={-1} pad="#d13d45" />
  <Post x={1} z={-1} pad="#3e6fdc" />
</>

const FRONT_POSTS = <>
  <Post x={-1} z={1} pad="#3e6fdc" />
  <Post x={1} z={1} pad="#d13d45" />
</>

function Ropes({ edges, fight, elapsed, opacity = 1 }: { edges: Edge[]; fight: Fight; elapsed: number; opacity?: number }) {
  return <g opacity={opacity}>
    {edges.map(edge => {
      const a = project(...edge.from)
      const b = project(...edge.to)
      const swing = wobble(fight, edge.side, elapsed) * 2
      const width = dp(0.45 * (a.scale + b.scale))
      return ROPES.map(({ height, color }) => {
        const ay = a.y - height * RING_UNIT * a.scale
        const by = b.y - height * RING_UNIT * b.scale
        const d = `M${dp(a.x)} ${dp(ay)}Q${dp((a.x + b.x) / 2 + edge.push[0] * swing)} ${dp((ay + by) / 2 + 0.9 * (a.scale + b.scale) + edge.push[1] * swing)} ${dp(b.x)} ${dp(by)}`
        return <g key={`${edge.side}${height}`} fill="none" strokeLinecap="round">
          <path d={d} stroke="#10153a" strokeOpacity=".5" strokeWidth={dp(width + 0.5)} />
          <path d={d} stroke={color} strokeWidth={width} />
        </g>
      })
    })}
  </g>
}

function glovePositions(frame: FighterFrame, elapsed: number): { front: Point; rear: Point } {
  const bob = Math.sin(elapsed / 150) * 1.4
  if (isFightMove(frame.action)) {
    const { reach, raise } = movePose(frame.action, frame.progress)
    return { front: [78 + reach * 42, 55 - raise * 44], rear: [63, 59 + bob] }
  }
  switch (frame.action) {
    case 'hurt': return { front: [63, 70], rear: [53, 72] }
    case 'fly': return { front: [90, 34], rear: [50, 30] }
    case 'win': {
      const wave = Math.sin(elapsed / 110) * 3
      return { front: [84, 14 + wave], rear: [47, 14 - wave] }
    }
    default: return { front: [78, 55 + bob], rear: [63, 59 - bob] }
  }
}

function Glove({ at, shoulder, color, edge }: { at: Point; shoulder: Point; color: string; edge: string }) {
  const [x, y] = at
  return <svg className="fight-glove" viewBox="0 0 100 80" aria-hidden="true">
    <path d={`M${shoulder[0]} ${shoulder[1]}Q${dp((shoulder[0] + x) / 2)} ${dp((shoulder[1] + y) / 2 + 6)} ${dp(x - 6)} ${dp(y)}`}
      className="fight-arm" />
    <g transform={`translate(${dp(x)} ${dp(y)})`} strokeLinecap="round" strokeLinejoin="round">
      <rect x="-13.5" y="-5" width="8" height="10" rx="2.2" fill="#f8f3e9" stroke={edge} strokeWidth="1.3" />
      <ellipse rx="10.5" ry="9.2" fill={color} stroke={edge} strokeWidth="1.7" />
      <ellipse cx="-2.6" cy="-3.6" rx="5.2" ry="2.6" fill="#fff" opacity=".38" />
      <path d="M-2 5.2Q3.4 7.2 8 3.2" fill="none" stroke={edge} strokeWidth="1.3" />
    </g>
  </svg>
}

function Stars({ elapsed }: { elapsed: number }) {
  return <div className="fight-stars">
    {[0, 1, 2].map(star => {
      const angle = elapsed / 260 + star * 2.0944
      return <i key={star} style={vars({ left: `${dp(50 + Math.cos(angle) * 26)}%`, top: `${dp(30 + Math.sin(angle) * 7)}%`, scale: dp(0.8 + Math.sin(angle) * 0.2) })} />
    })}
  </div>
}

const depth = (frame: FighterFrame) => frame.z < -1 ? 1 : Math.min(148, 100 + Math.round(frame.z * 50))

function Fighter({ index, animalId, paletteId, frame, elapsed, render }: {
  index: number; animalId: number; paletteId?: number; frame: FighterFrame; elapsed: number; render: RenderAnimal
}) {
  const { action, facing, out } = frame
  const place = project(frame.x, frame.z, frame.lift)
  const ground = project(frame.x, frame.z)
  const move = isFightMove(action) ? movePose(action, frame.progress) : undefined
  const hurt = action === 'hurt' ? hurtPose(frame.progress) : undefined
  const lunge = (move?.lunge ?? hurt?.shake ?? 0) * facing * 100
  const tilt = (move?.tilt ?? hurt?.tilt ?? 0) * facing + frame.spin
  const bounce = action === 'guard' ? -Math.abs(Math.sin(elapsed / 130 + index * 1.7)) * 4 : 0
  const stride = action === 'walk' ? frame.walked * 16 : action === 'fly' ? elapsed / 45 : action === 'win' ? elapsed / 80 : move ? 0.7 : 0
  const phase = Math.round(stride / 0.35) * 0.35
  const { front, rear } = glovePositions(frame, elapsed)
  const z = depth(frame)
  return <>
    <i className="fight-shadow" style={vars({
      left: `${dp(ground.x)}cqw`, top: `${dp(ground.y)}cqw`, '--s': dp(ground.scale), zIndex: z - 1,
      opacity: dp(0.38 / (1 + frame.lift * 2.5)),
    })} />
    <div className="fight-fighter" data-action={action} data-out={out || undefined}
      style={vars({ left: `${dp(place.x)}cqw`, top: `${dp(place.y)}cqw`, '--s': dp(place.scale), '--glove': GLOVES[index], zIndex: z })}>
      <div className="fight-marker">{index === 0 && <b>YOU</b>}<i /></div>
      <div className="fight-body" style={{
        transform: `translate(${dp(lunge)}% ${dp(bounce)}%) rotate(${dp(tilt)}deg)`,
        transformOrigin: action === 'fly' ? '50% 55%' : '50% 100%',
      }}>
        <div className="fight-pose" data-flash={hurt?.flash || undefined} style={{ scale: `${facing} 1` }}>
          {!out && <Glove at={rear} shoulder={[54, 56]} color={GLOVES[index]} edge={EDGES[index]} />}
          <Sprite render={render} animalId={animalId} phase={phase} pose={out ? 'sleep' : undefined} paletteId={paletteId} />
          {!out && <Glove at={front} shoulder={[62, 54]} color={GLOVES[index]} edge={EDGES[index]} />}
        </div>
        {out && <Stars elapsed={elapsed} />}
      </div>
    </div>
  </>
}

export function FightArena({ result, renderAnimal, elapsed }: {
  result: Competition; renderAnimal: RenderAnimal; elapsed: number
}) {
  const fight = useMemo(() => {
    const ranked = standings(result)
    const places = result.field.map((_, index) => ranked.findIndex(entry => entry.index === index) + 1)
    return createFight(places, `${result.date}:${result.pet}:${result.at}`)
  }, [result])
  const time = Math.max(0, Math.min(elapsed, fight.duration))
  const frames = sample(fight, time)
  const winner = result.field[fight.winner]
  const winAt = (fight.knockouts.at(-1)?.at ?? 0) + 1000

  let shake = 0
  for (const hit of fight.hits) {
    const age = time - hit.at
    if ((hit.knockout || hit.move === 'haymaker') && age >= 0 && age < 280) {
      shake += (hit.knockout ? 1 : 0.4) * Math.sin(age / 11) * (1 - age / 280)
    }
  }
  const cheer = Math.max(
    ...fight.knockouts.map(knockout => 1.3 * pulse(time - knockout.at - 150, 520)),
    time >= winAt ? 1.1 * Math.abs(Math.sin((time - winAt) / 130)) : 0,
  )

  const knockedOut = fight.knockouts.filter(knockout => time >= knockout.at)
  const announcement = time >= winAt ? `${winner.name} wins the fight.`
    : knockedOut.length ? `${result.field[knockedOut[knockedOut.length - 1].fighter].name} was knocked out of the ring.` : ''
  const banner = time < BELL_MS ? { text: 'Get ready…', age: time, kind: 'ready' }
    : time < BELL_MS + 900 ? { text: 'Fight!', age: time - BELL_MS, kind: 'bell' }
      : time >= winAt ? { text: `${winner.name} wins!`, age: time - winAt, kind: 'win' } : undefined

  return <div className="fight">
    <div className="fight-arena" aria-hidden="true" style={{ aspectRatio: `${ARENA.width} / ${ARENA.height}` }}>
      <div className="fight-scene" style={vars({ translate: `${dp(shake * 0.8)}cqw ${dp(shake * 0.5)}cqw` })}>
        <svg className="fight-layer" data-layer="backdrop" viewBox={`0 0 ${ARENA.width} ${ARENA.height}`}>
          {BACKDROP}
          <g transform={`translate(0 ${dp(-cheer)})`}>
            <rect y="9" width="100" height="12" fill="url(#fight-crowd-far)" />
            <rect y="15" width="100" height="12" fill="url(#fight-crowd-mid)" />
            <rect y="21" width="100" height="9" fill="url(#fight-crowd-near)" />
          </g>
          <g>
            <rect x="31" y="2" width="38" height="7.4" rx="1.4" fill="#17102f" stroke="#e1b04a" strokeWidth=".5" />
            <text x="50" y="7.4" textAnchor="middle" fontSize="4.2" fontWeight="800" letterSpacing=".4" fill="#ffd05a">FIGHT NIGHT</text>
          </g>
          {FLOOR}
        </svg>
        <svg className="fight-layer" data-layer="ring" viewBox={`0 0 ${ARENA.width} ${ARENA.height}`}>{RING_BASE}</svg>
        <svg className="fight-layer" data-layer="ropes" viewBox={`0 0 ${ARENA.width} ${ARENA.height}`}>
          <Ropes edges={BACK_EDGES} fight={fight} elapsed={time} />
        </svg>
        {result.field.map((entry, index) => <Fighter key={index} index={index} animalId={entry.animalId}
          paletteId={entry.paletteId} frame={frames[index]} elapsed={time} render={renderAnimal} />)}
        <svg className="fight-layer" data-layer="front" viewBox={`0 0 ${ARENA.width} ${ARENA.height}`}>
          {FRONT_POSTS}
          <Ropes edges={FRONT_EDGES} fight={fight} elapsed={time} opacity={0.82} />
        </svg>
        <div className="fight-effects">
          {fight.hits.map(hit => {
            const age = time - hit.at
            const length = hit.knockout ? KNOCKOUT_BURST_MS : BURST_MS
            if (age < 0 || age >= length) return null
            const p = project(hit.x, hit.z)
            const grow = Math.min(1, age / 110)
            const size = (hit.knockout ? 19 : 11) * (0.55 + 0.45 * grow * (2 - grow)) * p.scale
            return <span key={`${hit.at}-${hit.target}`} className="fight-burst" data-knockout={hit.knockout || undefined}
              style={vars({
                left: `${dp(p.x)}cqw`, top: `${dp(p.y - 7 * p.scale)}cqw`, '--size': `${dp(size)}cqw`,
                rotate: `${(hit.at / 20 % 7 - 3) * 4}deg`, opacity: dp(Math.min(1, 2.4 * (1 - age / length))),
              })}>
              <svg viewBox="-50 -50 100 100"><polygon points={STAR} /></svg>
              <b>{hit.knockout ? 'KO!' : WORDS[hit.move]}</b>
            </span>
          })}
          {fight.knockouts.map(knockout => {
            const age = (time - knockout.landed) / 650
            if (age < 0 || age >= 1) return null
            const p = project(knockout.x, knockout.z)
            return [-1, 0, 1].map(side => <i key={`${knockout.fighter}${side}`} className="fight-dust" style={vars({
              left: `${dp(p.x + side * age * 7 * p.scale)}cqw`, top: `${dp(p.y - age * 2.4)}cqw`,
              '--size': `${dp((2 + age * 4.5) * p.scale)}cqw`, opacity: dp(0.65 * (1 - age)),
            })} />)
          })}
          {time >= winAt && Array.from({ length: 28 }, (_, piece) => {
            const age = (time - winAt) / 1400
            return <i key={piece} className="fight-confetti" style={vars({
              left: `${(piece * 37 + 11) % 100}cqw`, top: `${dp(-4 + age * (62 + (piece * 13) % 34))}cqw`,
              rotate: `${dp(age * 540 * (piece % 2 ? 1 : -1) + piece * 40)}deg`,
              background: GLOVES[piece % 4], opacity: dp(Math.min(1, 3 * (1 - age))),
            })} />
          })}
          {banner && <div className="fight-banner" data-kind={banner.kind} style={vars({
            opacity: dp(banner.kind === 'bell' ? Math.min(1, banner.age / 100) * Math.min(1, (900 - banner.age) / 250) : Math.min(1, banner.age / 160)),
            scale: dp(0.6 + 0.4 * Math.min(1, banner.age / 200)),
          })}>{banner.text}</div>}
        </div>
      </div>
    </div>
    <ul className="fight-roster" aria-label="Fighters">
      {result.field.map((entry, index) => {
        const out = frames[index].out || frames[index].action === 'fly'
        return <li key={index} data-out={out || undefined} style={vars({ '--glove': GLOVES[index] })}>
          <i aria-hidden="true" />
          <span>{entry.name}{index === 0 && <strong> (you)</strong>}</span>
          {out && <em>Out</em>}
        </li>
      })}
    </ul>
    <p className="sr-only" role="status">{announcement}</p>
  </div>
}
