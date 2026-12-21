import { memo, useMemo, useRef, type ReactNode } from 'react'
import {
  GO_MS, hitPose, evadePose, LENGTH, OBSTACLES, RACE_STEP_MS, START,
  BODY, type Obstacle, type Race, type RaceEvent, type RaceSport, type RacerFrame,
} from '@/lib/garden-race'
import type { Competition } from '@/lib/garden-game'
import type { GardenRestPose, RenderAnimal } from './Garden'
import { CONTESTANT_COLORS as COLORS, dp, lerp, PLACES, STAR, useSize, vars } from './contest-shared'
import {
  ART_SIZE, CAVE, CLOUDS, FENCE, FLOWERS, HILLS, ObstacleArt, SharkArt, SignBoard, STANDS, Strip, SummitFlag, TREES, WALL, type ArtState, type Frame,
} from './GardenRaceArt'
import './GardenRace.css'

interface Layout {
  sport: RaceSport
  width: number
  height: number
  // Pixels per metre.
  unit: number
  // Metres visible along the course.
  view: number
  // Pixels between lanes, and how far a dodge carries an animal sideways.
  gap: number
  amp: number
  // Where each lane sits: the ground line when running, the middle when swimming, the centre of the route when climbing.
  lanes: { x: number; y: number; scale: number }[]
  horizon: number
  face: { left: number; width: number }
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
const ramp = (value: number) => { const t = clamp(value, 0, 1); return t * t * (3 - 2 * t) }
// How far above the ledge each kind of fall begins, in metres, and how long the drop takes.
const FALL = { rockslide: 11, snowfall: 7 } as const
const FALL_MS = 850

// Sprites are about three metres long, so the unit is chosen to keep them a sensible size on every screen.
function layoutFor(sport: RaceSport, width: number, height: number): Layout {
  if (sport === 'Climbing') {
    const unit = Math.min(width / 16.8, height / 20)
    const lane = Math.min(width / 4, 4.2 * unit)
    const left = (width - lane * 4) / 2
    return {
      sport, width, height, unit, view: height / unit, gap: lane, amp: Math.min(1.6 * unit, lane * 0.4), horizon: 0,
      face: { left, width: lane * 4 }, lanes: [0, 1, 2, 3].map(index => ({ x: left + (index + 0.5) * lane, y: 0, scale: 1 })),
    }
  }
  const view = clamp(width / 34, 19, 34)
  const unit = Math.min(width / view, height / 11)
  if (sport === 'Racing') {
    const gap = clamp(height * 0.15, 2 * unit, 5.4 * unit)
    const bottom = height * 0.9
    return {
      sport, width, height, unit, view: width / unit, gap, amp: 0, face: { left: 0, width }, horizon: bottom - 3.5 * gap - 1.4 * unit,
      lanes: [0, 1, 2, 3].map(index => ({ x: 0, y: bottom - (3 - index) * gap, scale: 0.8 + 0.13 * index })),
    }
  }
  const gap = clamp(height * 0.2, 3.6 * unit, 7 * unit)
  return {
    sport, width, height, unit, view: width / unit, gap, amp: Math.min(2.6 * unit, gap * 0.78), horizon: 0, face: { left: 0, width },
    lanes: [0, 1, 2, 3].map(index => ({ x: 0, y: height * 0.52 + (index - 1.5) * gap, scale: 1 })),
  }
}

// Past the finish the climbers coast a few metres further, so the summit ridge and the sky above it sit higher than the line.
const SUMMIT = LENGTH + 8
const SKY = LENGTH + 18

// The camera keeps the leader about two thirds of the way along the screen without losing the rest of the pack.
function follow(sport: RaceSport, lead: number, last: number, view: number) {
  const cam = Math.max(Math.min(lead - view * 0.62, last - view * 0.13), lead - view * 0.9)
  return clamp(cam, 0, (sport === 'Climbing' ? SKY - 2 : LENGTH + 10) - view)
}

function sample(race: Race, elapsed: number): RacerFrame[] {
  const position = elapsed / RACE_STEP_MS
  const index = Math.min(Math.floor(position), race.frames.length - 1)
  const next = race.frames[Math.min(index + 1, race.frames.length - 1)]
  const mix = position - index
  return race.frames[index].map((now, racer) => {
    const later = next[racer]
    if (later.action !== now.action || later.obstacle !== now.obstacle) return now
    return {
      ...now, x: lerp(now.x, later.x, mix), progress: lerp(now.progress, later.progress, mix),
      stride: lerp(now.stride, later.stride, mix), speed: lerp(now.speed, later.speed, mix),
    }
  })
}

interface Pose {
  lift: number
  dodge: number
  duck: number
  tilt: number
  spin: number
  squash: number
  scale: number
  shake: number
  flash: boolean
}

function poseOf(frame: RacerFrame, course: readonly Obstacle[], time: number): Pose {
  const base: Pose = { lift: 0, dodge: 0, duck: 0, tilt: 0, spin: 0, squash: 1, scale: 1, shake: 0, flash: false }
  const obstacle = course[frame.obstacle]
  if (frame.action === 'evade' && obstacle) return { ...base, ...evadePose(obstacle.evade, obstacle.side, frame.progress) }
  if (frame.action === 'hit' && obstacle) return { ...base, ...hitPose(obstacle.kind, frame.progress) }
  if (frame.action === 'win') return { ...base, lift: 0.7 * Math.abs(Math.sin(time / 150)) }
  if (frame.action === 'run' && frame.speed > 1) return { ...base, lift: 0.1 * Math.abs(Math.sin(frame.stride * 2.4)) }
  return base
}

const Sprite = memo(function Sprite({ render, animalId, phase, pose, paletteId }: {
  render: RenderAnimal; animalId: number; phase: number; pose?: GardenRestPose; paletteId?: number
}) {
  return <>{render(animalId, phase, pose, paletteId)}</>
})

function Racer({ index, lane, entry, frame, pose, layout, anchor, place, render }: {
  index: number; lane: number; entry: Competition['field'][number]; frame: RacerFrame; pose: Pose; layout: Layout
  anchor: { x: number; y: number }; place?: number; render: RenderAnimal
}) {
  const { unit, sport } = layout
  const scale = sport === 'Racing' ? layout.lanes[lane].scale : 1
  const phase = Math.round(frame.stride * 2.4 / 0.35) * 0.35
  const hop = pose.lift * unit * scale
  const squash = pose.squash * (1 - 0.42 * pose.duck)
  const swim = sport === 'Swimming' && frame.action === 'run' ? 6 + 4 * Math.sin(frame.stride * 2.4) : 0
  const turn = (sport === 'Climbing' ? -84 : 0) + swim + pose.tilt + pose.spin
  const body = `translate(${dp(pose.shake * unit)}px, ${sport === 'Racing' ? dp(-hop) : 0}px) rotate(${dp(turn)}deg) scale(${dp(pose.scale)}, ${dp(squash * pose.scale)})`
  const label = [index === 0 ? 'YOU' : '', place ? PLACES[place - 1] : ''].filter(Boolean).join(' · ')
  return <div className="race-racer" data-sport={sport} data-action={frame.action}
    style={vars({
      left: dp(anchor.x), top: dp(anchor.y), width: dp(3 * unit * scale), '--mark': COLORS[index],
      '--lift': `${dp(sport === 'Climbing' ? 0.6 * unit : 0)}px`, zIndex: 100 + lane * 10,
    })}>
    {sport === 'Racing' && <i className="race-shadow" style={{ opacity: dp(0.34 / (1 + pose.lift * 2)) }} />}
    <div className="race-marker" style={{ transform: `translateY(${sport === 'Racing' ? dp(-hop) : 0}px)` }}>
      {label && <b>{label}</b>}<i />
    </div>
    <div className="race-body" style={{ transform: body, transformOrigin: sport === 'Racing' ? '50% 100%' : '50% 50%' }}>
      <div className="race-pose" data-flash={pose.flash || undefined}>
        <Sprite render={render} animalId={entry.animalId} phase={phase} paletteId={entry.paletteId} />
      </div>
    </div>
  </div>
}

const eventTable = (race: Race) => {
  const table = race.lanes.map(() => new Map<number, RaceEvent>())
  for (const event of race.events) table[event.racer].set(event.obstacle, event)
  return table
}

interface Scene {
  layout: Layout
  cam: number
  time: number
}

// Everything that stands on the course: signs, logs, hedges, fish, whirlpools and drifts.
function Hazard({ obstacle, lane, event, layout, cam, time, racerX }: Scene & {
  obstacle: Obstacle; lane: number; event?: RaceEvent; racerX: number
}) {
  const { unit, sport, width, height, lanes } = layout
  const [w, h] = ART_SIZE[obstacle.kind]
  const scale = sport === 'Racing' ? lanes[lane].scale : sport === 'Climbing' ? 0.75 : 1
  const pw = w * unit * scale
  const ph = h * unit * scale
  const age = event ? time - event.at : -1e6
  const hit = event?.hit ?? false
  let left: number
  let top: number
  if (sport === 'Climbing') {
    left = lanes[lane].x - obstacle.side * 0.7 * unit
    top = height - (obstacle.at - cam) * unit
    if (top < -ph || top > height + ph) return null
  } else {
    left = (obstacle.at - cam) * unit
    if (left < -pw || left > width + pw) return null
    top = sport === 'Racing' ? lanes[lane].y - (obstacle.kind === 'bees' ? 0.6 * unit * scale : 0) : lanes[lane].y + obstacle.side * 0.9 * unit
  }
  // A swarm that has been disturbed chases the animal for a moment before it gives up.
  if (obstacle.kind === 'bees' && hit && age > 0) {
    const chase = ramp(age / 200) * (1 - ramp((age - 1300) / 700))
    left += (racerX - obstacle.at) * unit * chase
    top += 0.5 * unit * scale * chase
  }
  const state: ArtState = { time: time + lane * 173, age, hit }
  return <div className="race-hazard" data-kind={obstacle.kind} data-sport={sport}
    style={vars({ left: dp(left), top: dp(top), width: dp(pw), height: dp(ph), zIndex: 95 + lane * 10 })}>
    {obstacle.kind === 'shark'
      ? <SharkArt time={state.time} age={age} hit={hit} width={pw} height={ph} />
      : <ObstacleArt kind={obstacle.kind} state={state} width={pw} height={ph} />}
  </div>
}

const ROCKS = [
  { dx: -0.85, rise: 0.2, size: 1.5, spin: 380 },
  { dx: 0.05, rise: 0.7, size: 1.9, spin: -310 },
  { dx: 0.9, rise: 0, size: 1.2, spin: 470 },
] as const

// Rocks and snow break away from a ledge above the animal and arrive just as it does.
function Fall({ obstacle, lane, event, contact, layout, cam, time }: Scene & {
  obstacle: Obstacle; lane: number; event?: RaceEvent; contact: number
}) {
  const { unit, height, lanes } = layout
  const snow = obstacle.kind === 'snowfall'
  const origin = obstacle.at + FALL[snow ? 'snowfall' : 'rockslide']
  const drop = origin - contact
  const arrive = event?.at ?? 0
  const p = (time - (arrive - FALL_MS)) / FALL_MS
  const spent = Boolean(event?.hit) && p >= 1
  const place = (pos: number) => height - (pos - cam) * unit
  const heightAt = (t: number) => t < 0 ? origin : t < 1 ? contact + drop * (1 - t * t) : contact - 2 * drop * (t - 1)
  const centre = lanes[lane].x - obstacle.side * 0.7 * unit
  const ledge = place(origin)
  const shake = p < 0 && p > -0.7 ? Math.sin(time / 17) * 0.08 * unit * (1 + p / 0.7) : 0
  const showLedge = ledge > -3 * unit && ledge < height + 3 * unit
  const dropAt = place(heightAt(p))
  const showFall = !spent && dropAt > -4 * unit && dropAt < height + 4 * unit
  if (!showLedge && !showFall && !spent) return null
  const z = 105 + lane * 10
  const age = event && spent ? time - event.at : -1

  return <>
    {showLedge && <div className="race-hazard" data-kind="ledge" data-snow={snow || undefined}
      style={vars({ left: dp(lanes[lane].x), top: dp(ledge + 0.1 * unit), width: dp(4.6 * unit), height: dp(1.7 * unit), zIndex: 94 })}>
      <svg className="race-art" viewBox="0 0 92 34" aria-hidden="true">
        <path d="M0 34V12Q8 4 22 6Q36 -1 52 5Q70 0 82 8Q92 12 92 34Z" fill={snow ? '#f4f9ff' : '#6d6760'} stroke={snow ? '#aebfd9' : '#3d3834'} strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M6 18Q20 12 30 17T58 15T86 18" stroke={snow ? '#c9d8ee' : '#4d4741'} strokeWidth="1.6" fill="none" strokeLinecap="round" />
        {!snow && <path d="M10 30l6-8 6 8M60 30l5-6 5 6" fill="#554f49" />}
      </svg>
    </div>}
    {showFall && (snow
      ? <div className="race-hazard" data-kind="snow-clump" style={vars({
        left: dp(centre + shake), top: dp(dropAt), width: dp(2.8 * unit), height: dp(2.4 * unit), zIndex: z,
        rotate: `${dp(p > 0 ? p * 140 : 0)}deg`,
      })}>
        <svg className="race-art" viewBox="0 0 60 50" aria-hidden="true">
          <circle cx="30" cy="28" r="19" fill="#f4f9ff" stroke="#aebfd9" strokeWidth="1.6" />
          <circle cx="16" cy="32" r="11" fill="#fff" stroke="#aebfd9" strokeWidth="1.4" />
          <circle cx="43" cy="30" r="12" fill="#fff" stroke="#aebfd9" strokeWidth="1.4" />
          <path d="M22 20Q30 12 40 20" stroke="#cfdcf0" strokeWidth="2" fill="none" strokeLinecap="round" />
          {p > 0 && [[8, 6], [20, 0], [38, 4], [50, 8], [30, -6]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="2.6" fill="#fff" stroke="#c4d3ea" strokeWidth=".8" />)}
        </svg>
      </div>
      : ROCKS.map((rock, index) => <div key={index} className="race-hazard" data-kind="boulder" style={vars({
        left: dp(centre + rock.dx * unit + shake * (index % 2 ? -1 : 1)), top: dp(dropAt - rock.rise * unit * (p < 0 ? 1 : 0.4)),
        width: dp(rock.size * unit), height: dp(rock.size * unit * 0.9), zIndex: z, rotate: `${dp(Math.max(0, p) * rock.spin)}deg`,
      })}>
        <svg className="race-art" viewBox="0 0 40 36" aria-hidden="true">
          <path d="M4 30L2 14L12 4L28 2L38 12L36 28L22 34Z" fill="#8b8f98" stroke="#4d525c" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M12 4L16 16L2 14M28 2L24 16L38 12M16 16L24 16L22 34" fill="none" stroke="#5f646e" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M8 10L14 6" stroke="#c4c9d2" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </div>))}
    {spent && age >= 0 && age < 700 && Array.from({ length: 7 }, (_, piece) => {
      const t = age / 700
      const angle = (piece / 7) * Math.PI * 2 + 0.5
      return <i key={piece} className="race-chip" data-snow={snow || undefined} style={vars({
        left: dp(centre + Math.cos(angle) * t * 2.6 * unit), top: dp(place(contact) + Math.sin(angle) * t * 2.2 * unit + t * t * 2.4 * unit),
        width: dp((0.55 - 0.3 * t) * unit), height: dp((0.55 - 0.3 * t) * unit), opacity: dp(1 - t), zIndex: z,
      })} />
    })}
  </>
}

// Dust, bubbles and snow kicked up behind an animal, worked out from where it was a moment ago.
const TRAIL_STEP = 90
function Trail({ race, layout, cam, time }: Scene & { race: Race }) {
  const { unit, sport, lanes, height } = layout
  const bits: ReactNode[] = []
  race.frames[0].forEach((_, racer) => {
    const lane = race.lanes[racer]
    for (let k = 0; k < 6; k++) {
      const born = Math.floor(time / TRAIL_STEP) * TRAIL_STEP - k * TRAIL_STEP
      const age = (time - born) / (TRAIL_STEP * 6)
      if (born < GO_MS) continue
      const before = race.frames[Math.min(race.frames.length - 1, Math.round(born / RACE_STEP_MS))][racer]
      if (before.speed < 2.5 || before.action === 'evade' || before.action === 'wait') continue
      const wobble = ((born / TRAIL_STEP) * 7 + racer * 13) % 5 - 2
      let left: number
      let top: number
      let size: number
      if (sport === 'Climbing') {
        left = lanes[lane].x + wobble * 0.22 * unit
        top = height - (before.x - cam) * unit + (1.3 + age * 1.6) * unit
        size = (0.5 + age * 0.7) * unit
      } else {
        const behind = sport === 'Racing' ? 0.9 : 1.5
        left = (before.x - cam - behind) * unit
        size = (sport === 'Racing' ? 0.45 + age * 0.9 : 0.25 + age * 0.15) * unit * (sport === 'Racing' ? lanes[lane].scale : 1)
        top = sport === 'Racing'
          ? lanes[lane].y - (0.35 + age * 0.7) * unit
          : lanes[lane].y + wobble * 0.22 * unit - age * 2.2 * unit
      }
      bits.push(<i key={`${racer}-${k}`} className="race-puff" data-sport={sport}
        style={vars({ left: dp(left), top: dp(top), width: dp(size), height: dp(size), opacity: dp(0.6 * (1 - age)), zIndex: 90 + lane * 10 })} />)
    }
  })
  return <>{bits}</>
}

const px = (value: number) => `${dp(value)}px`

function RacingScenery({ layout, cam }: Scene) {
  const { unit, width, height, horizon, lanes, gap } = layout
  const frame: Frame = { width, height, unit, cam }
  const x = (pos: number) => (pos - cam) * unit
  const back = lanes[0].y - gap / 2
  // The grandstand shrinks to fit when the sky is short.
  const stands = clamp((horizon - 0.9 * unit) / (0.11 * unit), 24, 50)
  const sign = (pos: number, text: string, finish?: boolean) => {
    const left = x(pos) - 3 * unit
    return left > -6 * unit && left < width
      ? <div className="race-sign" style={vars({ left: dp(left), top: dp(back - 3.5 * unit) })}>
        <SignBoard text={text} finish={finish} width={6 * unit} height={3.6 * unit} />
      </div>
      : null
  }
  return <>
    <Strip viewBox="0 0 600 80" meters={34} factor={0.05} frame={frame} edge="top" offset={height * 0.03}>{CLOUDS}</Strip>
    <Strip viewBox="0 0 600 60" meters={30} factor={0.14} frame={frame} edge="bottom" offset={height - horizon}>{HILLS}</Strip>
    <Strip viewBox="0 -20 800 120" meters={36} factor={0.3} frame={frame} edge="bottom" offset={height - horizon - 0.25 * unit}>{TREES}</Strip>
    <Strip viewBox="0 0 1000 110" meters={stands} factor={0.8} frame={frame} edge="bottom" offset={height - horizon - 0.3 * unit}>{STANDS}</Strip>
    <div className="race-field" style={vars({ top: px(horizon), '--u': px(unit), '--shift': px(-cam * unit) })} />
    <Strip viewBox="0 0 200 30" meters={10} factor={1} frame={frame} edge="bottom" offset={height - back + 0.05 * unit}>{FENCE}</Strip>
    {lanes.map((_, index) => <div key={index} className="race-lane" data-alt={index % 2 || undefined}
      style={vars({ top: px(lanes[index].y - gap / 2), height: px(gap), '--u': px(unit), '--shift': px(-cam * unit) })} />)}
    {sign(START, 'START')}
    {sign(LENGTH, 'FINISH', true)}
    <div className="race-gate" data-kind="start" style={vars({ left: px(x(START + BODY) - 0.18 * unit), top: px(back), height: px(4 * gap), width: px(0.36 * unit) })} />
    <div className="race-gate" data-kind="finish" style={vars({ left: px(x(LENGTH) - 0.6 * unit), top: px(back), height: px(4 * gap), width: px(1.2 * unit), '--u': px(unit * 0.6) })} />
  </>
}

function RacingForeground({ layout, cam }: Scene) {
  const { unit, width, height } = layout
  return <div className="race-front">
    <Strip viewBox="0 0 600 30" meters={24} factor={1.25} frame={{ width, height, unit, cam }} edge="bottom" offset={0}>{FLOWERS}</Strip>
  </div>
}

function SwimmingScenery({ layout, cam }: Scene) {
  const { unit, width, height, lanes, gap } = layout
  const frame: Frame = { width, height, unit, cam }
  const x = (pos: number) => (pos - cam) * unit
  return <>
    <Strip viewBox="0 0 800 400" meters={38} factor={0.1} frame={frame} edge="top" across={height}>{CAVE.rays}</Strip>
    <Strip viewBox="0 0 800 130" meters={40} factor={0.2} frame={frame} edge="top" across={height * 0.15}>{CAVE.farTop}</Strip>
    <Strip viewBox="0 0 800 130" meters={40} factor={0.2} frame={frame} edge="bottom" across={height * 0.15}>{CAVE.farBottom}</Strip>
    <Strip viewBox="0 0 800 190" meters={34} factor={0.5} frame={frame} edge="top" across={height * 0.19}>{CAVE.nearTop}</Strip>
    <Strip viewBox="0 0 800 190" meters={34} factor={0.5} frame={frame} edge="bottom" across={height * 0.19}>{CAVE.nearBottom}</Strip>
    {[0, 1, 2].map(index => <div key={index} className="race-rope"
      style={vars({ top: px(lanes[index].y + gap / 2 - 0.1 * unit), height: px(0.2 * unit), '--u': px(unit), '--shift': px(-cam * unit) })} />)}
    <div className="race-gate" data-kind="start" style={vars({ left: px(x(START + BODY) - 0.4 * unit), top: 0, height: '100%', width: px(0.8 * unit) })}><b>START</b></div>
    <div className="race-gate" data-kind="finish" style={vars({ left: px(x(LENGTH) - 0.7 * unit), top: 0, height: '100%', width: px(1.4 * unit), '--u': px(unit * 0.7) })}><b>FINISH</b></div>
  </>
}

const ROUTE_COLORS = ['#ff7aa8', '#ffd447', '#59c9ff', '#8fe07a']
const HOLDS = <>
  {ROUTE_COLORS.flatMap((color, route) => Array.from({ length: 11 }, (_, k) => {
    const y = 12 + k * 30 + (route * 7 + k * 13) % 9
    const x = 50 + route * 100 + ((k * 37 + route * 19) % 41) - 20
    return <g key={`${route}-${k}`} transform={`translate(${x} ${y})`}>
      <ellipse rx="6.5" ry="5" fill={color} stroke="#0004" strokeWidth="1.2" />
      <ellipse cx="-1.6" cy="-1.6" rx="2.4" ry="1.4" fill="#fff" opacity=".55" />
    </g>
  }))}
</>

function Tent({ color, width }: { color: string; width: number }) {
  return <svg className="race-art" viewBox="0 0 100 70" style={{ width, height: width * 0.7 }} aria-hidden="true">
    <path d="M6 66L50 8L94 66Z" fill={color} stroke="#0005" strokeWidth="2.4" strokeLinejoin="round" />
    <path d="M50 8L50 66L34 66Z" fill="#0002" />
    <path d="M50 34L66 66H34Z" fill="#2a2a3a" />
    <path d="M50 8V0M50 2H64L58 6L64 10H50" stroke="#4a3a2a" strokeWidth="2" fill="#ffd447" strokeLinejoin="round" />
  </svg>
}

function ClimbingScenery({ layout, cam }: Scene) {
  const { unit, width, height, face, lanes, gap } = layout
  const frame: Frame = { width, height, unit, cam }
  const place = (pos: number) => height - (pos - cam) * unit
  const total = (LENGTH + 20) * unit
  const tile = face.width * 330 / 400
  const camp = place(3.4)
  const summit = place(SUMMIT)
  return <>
    <div className="race-altitude" style={vars({ height: px((SKY + 10) * unit), translate: `0 ${px(place(SKY))}` })} />
    <div className="race-range" style={vars({ translate: `0 ${px(Math.min(cam * unit * 0.3, height * 0.28))}` })} />
    <div className="race-face" style={vars({ clipPath: `inset(${px(Math.max(0, summit))} 0 0 0)` })}>
      <Strip viewBox="0 0 400 330" meters={tile / unit} factor={1} frame={frame} vertical across={face.width} offset={face.left}>{WALL}</Strip>
      <div className="race-snow" style={vars({ left: px(face.left), width: px(face.width), height: px(total), translate: `0 ${px(place(LENGTH + 10))}` })} />
      <Strip viewBox="0 0 400 330" meters={tile / unit} factor={1} frame={frame} vertical across={face.width} offset={face.left}>{HOLDS}</Strip>
      <div className="race-edge" style={vars({ left: px(face.left), width: px(face.width) })} />
      {lanes.map((lane, index) => <div key={index} className="race-rope" data-vertical
        style={vars({ left: px(lane.x - 0.09 * unit), width: px(0.18 * unit), '--u': px(unit), '--shift': px(cam * unit) })} />)}
      {[1, 2, 3].map(index => <div key={index} className="race-seam" style={vars({ left: px(face.left + index * gap - 1) })} />)}
    </div>
    {summit > -unit && <div className="race-ridge" style={vars({ left: px(face.left), width: px(face.width), top: px(summit - 0.5 * unit), height: px(0.9 * unit) })} />}
    {camp < height + 6 * unit && <>
      <div className="race-camp" style={vars({ top: px(camp), left: px(face.left), width: px(face.width) })} />
      {[[0.3, '#e0413f', 4.4], [2.55, '#3f72e0', 3.6]].map(([where, color, size]) =>
        <div key={where as number} className="race-tent" style={vars({ left: px(face.left + (where as number) * gap), top: px(camp - (size as number) * 0.7 * unit + 0.4 * unit) })}>
          <Tent color={color as string} width={(size as number) * unit} />
        </div>)}
      <div className="race-sign" style={vars({ left: px(face.left + face.width / 2 - 3 * unit), top: px(place(5) - 3.5 * unit) })}>
        <SignBoard text="START" width={6 * unit} height={3.6 * unit} />
      </div>
    </>}
    <div className="race-gate" data-kind="finish" data-vertical style={vars({ left: px(face.left), width: px(face.width), top: px(place(LENGTH) - 0.5 * unit), height: px(unit), '--u': px(unit * 0.5) })} />
    {summit > -8 * unit && <div className="race-sign" style={vars({ left: px(face.left + face.width - 4.4 * unit), top: px(summit - 4.6 * unit) })}>
      <SummitFlag width={4 * unit} height={5 * unit} />
    </div>}
  </>
}

function anchorOf(layout: Layout, lane: number, frame: RacerFrame, pose: Pose, cam: number, time: number) {
  const { sport, unit, height, lanes, amp } = layout
  if (sport === 'Racing') return { x: (frame.x - cam) * unit, y: lanes[lane].y }
  if (sport === 'Swimming') {
    return { x: (frame.x - cam) * unit, y: lanes[lane].y - pose.dodge * amp + Math.sin(time / 260 + lane * 1.7) * 0.12 * unit }
  }
  const reach = 1.25 * unit
  const side = lanes[lane].x + pose.dodge * amp + Math.sin(time / 300 + lane) * 0.06 * unit
  return { x: clamp(side, layout.face.left + reach, layout.face.left + layout.face.width - reach), y: height - (frame.x - cam) * unit }
}

const WORD_SIZE = { Racing: 4.6, Swimming: 4.8, Climbing: 4.4 } as const

export function RaceArena({ result, race, renderAnimal, elapsed }: {
  result: Competition; race: Race; renderAnimal: RenderAnimal; elapsed: number
}) {
  const stage = useRef<HTMLDivElement>(null)
  const { width, height } = useSize(stage)
  const table = useMemo(() => eventTable(race), [race])
  const layout = useMemo(() => width && height ? layoutFor(race.sport, width, height) : undefined, [race.sport, width, height])
  const time = clamp(elapsed, 0, race.duration)
  const frames = sample(race, time)
  const winner = result.field[race.winner]
  const winAt = race.finishes[race.winner]
  const sport = race.sport

  const lead = Math.max(...frames.map(frame => frame.x))
  const last = Math.min(...frames.map(frame => frame.x))
  const cam = layout ? follow(layout.sport, lead, last, layout.view) : 0
  const poses = frames.map(frame => poseOf(frame, race.course, time))
  const scene: Scene | undefined = layout && { layout, cam, time }
  const anchors = layout ? frames.map((frame, racer) => anchorOf(layout, race.lanes[racer], frame, poses[racer], cam, time)) : []
  const done = frames.map(frame => frame.action === 'finish' || frame.action === 'win')

  const finished = race.finishes.map((at, racer) => ({ at, racer })).filter(entry => time >= entry.at).sort((a, b) => a.at - b.at)
  const latest = finished.at(-1)
  const announcement = latest
    ? latest.racer === race.winner ? `${winner.name} wins the ${sport.toLowerCase()}.` : `${result.field[latest.racer].name} finishes ${PLACES[finished.length - 1]}.`
    : time >= GO_MS ? 'Go!' : ''
  const banner = time < 1000 ? { text: 'Ready…', age: time, kind: 'ready' }
    : time < GO_MS ? { text: 'Set…', age: time - 1000, kind: 'ready' }
      : time < GO_MS + 900 ? { text: 'Go!', age: time - GO_MS, kind: 'go' }
        : time >= winAt + 200 ? { text: `${winner.name} wins!`, age: time - winAt - 200, kind: 'win' } : undefined

  return <div className="race" data-sport={sport}>
    <div ref={stage} className="race-stage" aria-hidden="true">
      {layout && scene && <div className="race-scene">
        {sport === 'Racing' && <RacingScenery {...scene} />}
        {sport === 'Swimming' && <SwimmingScenery {...scene} />}
        {sport === 'Climbing' && <ClimbingScenery {...scene} />}
        {race.course.map(obstacle => race.lanes.map((lane, racer) => {
          const event = table[racer].get(obstacle.id)
          if (obstacle.kind === 'rockslide' || obstacle.kind === 'snowfall') {
            const contact = event ? race.frames[Math.min(race.frames.length - 1, Math.round(event.at / RACE_STEP_MS))][racer].x : obstacle.at
            return <Fall key={`${racer}-${obstacle.id}`} {...scene} obstacle={obstacle} lane={lane} event={event} contact={contact} />
          }
          return <Hazard key={`${racer}-${obstacle.id}`} {...scene} obstacle={obstacle} lane={lane} event={event} racerX={frames[racer].x} />
        }))}
        <Trail {...scene} race={race} />
        {result.field.map((entry, index) => <Racer key={index} index={index} lane={race.lanes[index]} entry={entry} frame={frames[index]}
          pose={poses[index]} layout={layout} anchor={anchors[index]} place={done[index] ? frames[index].rank : undefined} render={renderAnimal} />)}
        {sport === 'Racing' && <RacingForeground {...scene} />}
        <div className="race-effects">
          {race.events.map(event => {
            const age = time - event.at
            if (!event.hit || age < 0 || age >= 900) return null
            const spot = anchors[event.racer]
            const lane = race.lanes[event.racer]
            const grow = Math.min(1, age / 110)
            const size = Math.max(56, WORD_SIZE[sport] * layout.unit) * (0.55 + 0.45 * grow * (2 - grow))
            const above = sport === 'Racing' ? 2.4 * layout.unit * layout.lanes[lane].scale : sport === 'Swimming' ? 1.5 * layout.unit : 0.4 * layout.unit
            const aside = sport === 'Climbing' ? 1.8 * layout.unit : sport === 'Swimming' ? 0.6 * layout.unit : 0
            return <span key={`${event.racer}-${event.obstacle}`} className="race-pop"
              style={vars({ left: px(spot.x + aside), top: px(spot.y - above), '--size': px(size), opacity: dp(Math.min(1, 2.4 * (1 - age / 900))) })}>
              <svg viewBox="-50 -50 100 100"><polygon points={STAR} /></svg>
              <b>{OBSTACLES[race.course[event.obstacle].kind].word}</b>
            </span>
          })}
          {time >= winAt && Array.from({ length: 28 }, (_, piece) => {
            const age = (time - winAt) / Math.max(1, race.duration - winAt)
            return <i key={piece} className="race-confetti" style={vars({
              left: `${(piece * 37 + 11) % 100}%`, top: px(-14 - (piece * 29) % 90 + age * (layout.height + 140 + (piece * 13) % 120)),
              rotate: `${dp(age * 540 * (piece % 2 ? 1 : -1) + piece * 40)}deg`, background: COLORS[piece % 4], opacity: dp(Math.min(1, 3 * (1 - age))),
            })} />
          })}
          {banner && <div className="race-banner" data-kind={banner.kind} style={vars({
            opacity: dp(banner.kind === 'go' ? Math.min(1, banner.age / 100) * Math.min(1, (900 - banner.age) / 250) : Math.min(1, banner.age / 160)),
            scale: dp(0.6 + 0.4 * Math.min(1, banner.age / 200)),
          })}>{banner.text}</div>}
        </div>
        <div className="race-progress">
          <span>
            {frames.map((frame, index) => <i key={index} data-you={index === 0 || undefined}
              style={vars({ left: `${dp(clamp((frame.x - START) / (LENGTH - START), 0, 1) * 100)}%`, '--mark': COLORS[index] })} />)}
          </span>
        </div>
      </div>}
    </div>
    <ul className="contest-roster" aria-label="Racers">
      {result.field.map((entry, index) => <li key={index} style={vars({ '--mark': COLORS[index] })}>
        <i aria-hidden="true" />
        <span>{entry.name}{index === 0 && <strong> (you)</strong>}</span>
        {time >= GO_MS + 1000 && <em>{PLACES[frames[index].rank - 1]}</em>}
      </li>)}
    </ul>
    <p className="sr-only" role="status">{announcement}</p>
  </div>
}
