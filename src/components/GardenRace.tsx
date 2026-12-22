import { Fragment, memo, useMemo, useRef, type ReactNode } from 'react'
import {
  GO_MS, hitPose, evadePose, LENGTH, OBSTACLES, RACE_STEP_MS, START,
  BODY, type Obstacle, type Race, type RaceEvent, type RaceSport, type RacerFrame,
} from '@/lib/garden-race'
import { CHANNEL } from '@/lib/garden-roam'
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
  // Pixels per metre, which sizes every sprite and hazard.
  unit: number
  // Pixels per metre across the cave or the mountain. A tall, narrow screen spreads the animals out further than it scales them, so the water still fills it.
  lat: number
  // Metres visible along the course.
  view: number
  // Racing only: the pixels between lanes, and where each lane sits on the ground.
  gap: number
  lanes: { x: number; y: number; scale: number }[]
  // Swimming and climbing: where the middle of the cave (down from the top) or of the mountain (along from the left) is.
  mid: number
  horizon: number
  face: { left: number; width: number }
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
const ramp = (value: number) => { const t = clamp(value, 0, 1); return t * t * (3 - 2 * t) }
// How far above the pile each kind of fall begins, in metres, and how long the drop takes.
const FALL = { rockslide: 11, snowfall: 11 } as const
const FALL_MS = 850
// Swimmers and climbers share the whole width of the cave or the mountain.
const ACROSS = 2 * CHANNEL

// Sprites are about three metres long, so the unit is chosen to keep them a sensible size on every screen.
function layoutFor(sport: RaceSport, width: number, height: number): Layout {
  if (sport === 'Climbing') {
    // The face is a ledge of rock wider than the channel on each side, and nothing is stretched.
    const unit = Math.min(width / (ACROSS + 2), height / 20)
    const across = (ACROSS + 2) * unit
    return {
      sport, width, height, unit, lat: unit, view: height / unit, gap: 0, lanes: [], mid: width / 2, horizon: 0,
      face: { left: (width - across) / 2, width: across },
    }
  }
  const view = clamp(width / 34, 19, 34)
  if (sport === 'Racing') {
    const unit = Math.min(width / view, height / 11)
    const gap = clamp(height * 0.15, 2 * unit, 5.4 * unit)
    const bottom = height * 0.9
    return {
      sport, width, height, unit, lat: unit, view: width / unit, gap, mid: 0, face: { left: 0, width }, horizon: bottom - 3.5 * gap - 1.4 * unit,
      lanes: [0, 1, 2, 3].map(index => ({ x: 0, y: bottom - (3 - index) * gap, scale: 0.8 + 0.13 * index })),
    }
  }
  // The water is as tall as the channel and fills most of the screen, but a sprite never gets much bigger than the room it has.
  const fit = height * 0.78 / ACROSS
  const unit = Math.min(width / view, fit * 1.3)
  return { sport, width, height, unit, lat: Math.min(fit, unit * 1.5), view: width / unit, gap: 0, lanes: [], mid: height / 2, horizon: 0, face: { left: 0, width } }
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
    // Sideways movement is smooth whatever the animal is doing, so it is always blended.
    const across = { y: lerp(now.y, later.y, mix), vy: lerp(now.vy, later.vy, mix) }
    if (later.action !== now.action || later.obstacle !== now.obstacle) return { ...now, ...across }
    return {
      ...now, ...across, x: lerp(now.x, later.x, mix), progress: lerp(now.progress, later.progress, mix),
      stride: lerp(now.stride, later.stride, mix), speed: lerp(now.speed, later.speed, mix),
    }
  })
}

interface Pose {
  lift: number
  duck: number
  tilt: number
  spin: number
  squash: number
  scale: number
  shake: number
  flash: boolean
}

function poseOf(frame: RacerFrame, course: readonly Obstacle[], time: number): Pose {
  const base: Pose = { lift: 0, duck: 0, tilt: 0, spin: 0, squash: 1, scale: 1, shake: 0, flash: false }
  const obstacle = course[frame.obstacle]
  const evade = obstacle && OBSTACLES[obstacle.kind].evade
  if (frame.action === 'evade' && evade) return { ...base, ...evadePose(evade, frame.progress) }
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

function Racer({ index, lane, entry, frame, pose, layout, anchor, depth, place, render }: {
  index: number; lane: number; entry: Competition['field'][number]; frame: RacerFrame; pose: Pose; layout: Layout
  anchor: { x: number; y: number }; depth: number; place?: number; render: RenderAnimal
}) {
  const { unit, lat, sport } = layout
  const scale = sport === 'Racing' ? layout.lanes[lane].scale : 1
  const phase = Math.round(frame.stride * 2.4 / 0.35) * 0.35
  const hop = pose.lift * unit * scale
  const squash = pose.squash * (1 - 0.42 * pose.duck)
  // Swimmers pitch towards where they are heading and climbers lean into it, so steering round a hazard reads as steering.
  const heading = clamp(Math.atan2(frame.vy * lat, Math.max(frame.speed, 3) * unit) * 180 / Math.PI, -32, 32)
  const swim = sport === 'Swimming' ? (frame.action === 'run' ? 6 + 4 * Math.sin(frame.stride * 2.4) : 0) - heading : 0
  const turn = (sport === 'Climbing' ? -84 + heading : 0) + swim + pose.tilt + pose.spin
  const body = `translate(${dp(pose.shake * unit)}px, ${sport === 'Racing' ? dp(-hop) : 0}px) rotate(${dp(turn)}deg) scale(${dp(pose.scale)}, ${dp(squash * pose.scale)})`
  const label = [index === 0 ? 'YOU' : '', place ? PLACES[place - 1] : ''].filter(Boolean).join(' · ')
  return <div className="race-racer" data-sport={sport} data-action={frame.action}
    style={vars({
      left: dp(anchor.x), top: dp(anchor.y), width: dp(3 * unit * scale), '--mark': COLORS[index],
      '--lift': `${dp(sport === 'Climbing' ? 0.6 * unit : 0)}px`, zIndex: depth,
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

// Everything that stands in a lane of the running track: signs, logs, hedges and swarms. Each lane has its own copy of the course.
function Hazard({ obstacle, lane, event, layout, cam, time, racerX }: Scene & {
  obstacle: Obstacle; lane: number; event?: RaceEvent; racerX: number
}) {
  const { unit, width, lanes } = layout
  const [w, h] = ART_SIZE[obstacle.kind]
  const scale = lanes[lane].scale
  const pw = w * unit * scale
  const ph = h * unit * scale
  const age = event ? time - event.at : -1e6
  const hit = event?.hit ?? false
  let left = (obstacle.at - cam) * unit
  if (left < -pw || left > width + pw) return null
  let top = lanes[lane].y - (obstacle.kind === 'bees' ? 0.6 * unit * scale : 0)
  // A swarm that has been disturbed chases the animal for a moment before it gives up.
  if (obstacle.kind === 'bees' && hit && age > 0) {
    const chase = ramp(age / 200) * (1 - ramp((age - 1300) / 700))
    left += (racerX - obstacle.at) * unit * chase
    top += 0.5 * unit * scale * chase
  }
  const state: ArtState = { time: time + lane * 173, age, hit }
  return <div className="race-hazard" data-kind={obstacle.kind} data-sport="Racing"
    style={vars({ left: dp(left), top: dp(top), width: dp(pw), height: dp(ph), zIndex: 95 + lane * 10 })}>
    <ObstacleArt kind={obstacle.kind} state={state} width={pw} height={ph} />
  </div>
}

// How far a school of fish has scattered a moment after an animal swam through it, and how much they have regrouped since.
const scatterAt = (age: number) => age <= 0 ? 0 : ramp(age / 400) * (1 - ramp((age - 700) / 1500))

// The cave and the mountain are shared, so each hazard is drawn once. Every animal that goes by sets it off, whether or not it touches it.
function OpenHazard({ obstacle, events, layout, cam, time }: Scene & { obstacle: Obstacle; events: readonly RaceEvent[] }) {
  const { unit, lat, sport, width, height, mid } = layout
  const [w, h] = ART_SIZE[obstacle.kind]
  const scale = sport === 'Climbing' ? 0.65 : 1
  const pw = w * unit * scale
  const ph = h * unit * scale
  let left: number
  let top: number
  if (sport === 'Climbing') {
    left = mid + obstacle.y * lat
    top = height - (obstacle.at - cam) * unit
    if (top < -ph || top > height + ph) return null
  } else {
    left = (obstacle.at - cam) * unit
    if (left < -pw || left > width + pw) return null
    top = mid - obstacle.y * lat
  }
  const scatter = Math.max(0, ...events.map(event => scatterAt(time - event.at + 250)))
  // A shark opens wide as an animal comes within reach, a little earlier the closer the animal is going to get.
  const bite = Math.max(0, ...events.map(event => 1 - Math.abs(time - event.at + (event.hit ? 120 : 350)) / 380))
  const snap = events.some(event => event.hit && time - event.at > 0 && time - event.at < 160)
  const state: ArtState = { time: time + obstacle.id * 173, age: -1e6, hit: false, scatter }
  return <div className="race-hazard" data-kind={obstacle.kind} data-sport={sport}
    style={vars({ left: dp(left), top: dp(top), width: dp(pw), height: dp(ph), zIndex: 95 })}>
    {obstacle.kind === 'shark'
      ? <SharkArt time={state.time} bite={bite} snap={snap} width={pw} height={ph} />
      : <ObstacleArt kind={obstacle.kind} state={state} width={pw} height={ph} />}
  </div>
}

// The ledge that rocks or snow break away from, and the loose pile below it that shows where they land.
function Ledge({ obstacle, layout, cam }: Scene & { obstacle: Obstacle }) {
  const { unit, lat, height, mid } = layout
  const snow = obstacle.kind === 'snowfall'
  const x = mid + obstacle.y * lat
  const ledge = height - (obstacle.at + FALL[snow ? 'snowfall' : 'rockslide'] - cam) * unit
  const pile = height - (obstacle.at - cam) * unit
  const showLedge = ledge > -3 * unit && ledge < height + 3 * unit
  const showPile = pile > -2 * unit && pile < height + 2 * unit
  if (!showLedge && !showPile) return null
  return <>
    {showLedge && <div className="race-hazard" data-kind="ledge" data-snow={snow || undefined}
      style={vars({ left: dp(x), top: dp(ledge + 0.1 * unit), width: dp(3.6 * unit), height: dp(1.33 * unit), zIndex: 94 })}>
      <svg className="race-art" viewBox="0 0 92 34" aria-hidden="true">
        <path d="M0 34V12Q8 4 22 6Q36 -1 52 5Q70 0 82 8Q92 12 92 34Z" fill={snow ? '#f4f9ff' : '#6d6760'} stroke={snow ? '#aebfd9' : '#3d3834'} strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M6 18Q20 12 30 17T58 15T86 18" stroke={snow ? '#c9d8ee' : '#4d4741'} strokeWidth="1.6" fill="none" strokeLinecap="round" />
        {!snow && <path d="M10 30l6-8 6 8M60 30l5-6 5 6" fill="#554f49" />}
      </svg>
    </div>}
    {showPile && <div className="race-hazard" data-kind="scree" data-snow={snow || undefined}
      style={vars({ left: dp(x), top: dp(pile), width: dp(2.8 * unit), height: dp(1.4 * unit), zIndex: 94 })}>
      <svg className="race-art" viewBox="0 0 60 30" aria-hidden="true">
        {snow
          ? <>
            <ellipse cx="30" cy="26" rx="28" ry="3.4" fill="#7a8fb033" />
            <path d="M3 27Q6 15 20 16Q26 6 38 13Q52 12 57 27Z" fill="#f7fbff" stroke="#b8c9e2" strokeWidth="1.3" strokeLinejoin="round" />
            <path d="M14 22Q26 17 38 21" stroke="#c9d8ee" strokeWidth="1.4" fill="none" strokeLinecap="round" />
          </>
          : <>
            <ellipse cx="30" cy="26" rx="28" ry="3.4" fill="#0000002e" />
            <path d="M4 27L8 18L16 15L21 21L28 10L38 14L42 22L50 17L56 27Z" fill="#8b8f98" stroke="#4d525c" strokeWidth="1.3" strokeLinejoin="round" />
            <path d="M16 15L21 21L8 18M28 10L26 19L21 21M38 14L34 20L42 22" fill="none" stroke="#5f646e" strokeWidth="1" strokeLinejoin="round" />
          </>}
      </svg>
    </div>}
  </>
}

const ROCKS = [
  { dx: -0.5, rise: 0.2, size: 1.4, spin: 380 },
  { dx: 0.05, rise: 0.7, size: 1.7, spin: -310 },
  { dx: 0.55, rise: 0, size: 1.1, spin: 470 },
] as const

// Rocks and snow break away from the ledge and arrive just as an animal does. A fall that hits the animal bursts. One that misses carries on down the face.
function Fall({ obstacle, event, landing, layout, cam, time }: Scene & {
  obstacle: Obstacle; event: RaceEvent; landing: { x: number; y: number }
}) {
  const { unit, lat, height, mid } = layout
  const snow = obstacle.kind === 'snowfall'
  const origin = obstacle.at + FALL[snow ? 'snowfall' : 'rockslide']
  const drop = origin - landing.x
  const p = (time - (event.at - FALL_MS)) / FALL_MS
  const spent = event.hit && p >= 1
  const place = (pos: number) => height - (pos - cam) * unit
  const heightAt = (t: number) => t < 0 ? origin : t < 1 ? landing.x + drop * (1 - t * t) : landing.x - 2 * drop * (t - 1)
  const centre = mid + landing.y * lat
  const shake = p < 0 && p > -0.7 ? Math.sin(time / 17) * 0.08 * unit * (1 + p / 0.7) : 0
  const dropAt = place(heightAt(p))
  const showFall = p > -0.7 && !spent && dropAt > -4 * unit && dropAt < height + 4 * unit
  const age = spent ? time - event.at : -1
  if (!showFall && !(age >= 0 && age < 700)) return null
  const z = 120
  // The rocks work loose on the ledge a moment before they go.
  const fade = dp(clamp((p + 0.7) / 0.2, 0, 1))

  return <>
    {showFall && (snow
      ? <div className="race-hazard" data-kind="snow-clump" style={vars({
        left: dp(centre + shake), top: dp(dropAt), width: dp(2.8 * unit), height: dp(2.4 * unit), zIndex: z, opacity: fade,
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
        width: dp(rock.size * unit), height: dp(rock.size * unit * 0.9), zIndex: z, opacity: fade, rotate: `${dp(Math.max(0, p) * rock.spin)}deg`,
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
        left: dp(centre + Math.cos(angle) * t * 2.6 * unit), top: dp(place(landing.x) + Math.sin(angle) * t * 2.2 * unit + t * t * 2.4 * unit),
        width: dp((0.55 - 0.3 * t) * unit), height: dp((0.55 - 0.3 * t) * unit), opacity: dp(1 - t), zIndex: z,
      })} />
    })}
  </>
}

// The hazards that swimmers and climbers share, and how each one reacts to the animals that go by.
function OpenCourse({ race, layout, cam, time }: Scene & { race: Race }) {
  const passes = useMemo(() => race.course.map(obstacle => race.events.filter(event => event.obstacle === obstacle.id)), [race])
  return <>
    {race.course.map(obstacle => {
      const events = passes[obstacle.id]
      if (obstacle.kind !== 'rockslide' && obstacle.kind !== 'snowfall') {
        return <OpenHazard key={obstacle.id} obstacle={obstacle} events={events} layout={layout} cam={cam} time={time} />
      }
      return <Fragment key={obstacle.id}>
        <Ledge obstacle={obstacle} layout={layout} cam={cam} time={time} />
        {events.map(event => {
          const frame = race.frames[Math.min(race.frames.length - 1, Math.round(event.at / RACE_STEP_MS))][event.racer]
          // Debris that misses lands just beside the animal, on the side it is not on.
          const landing = event.hit ? { x: frame.x, y: frame.y } : { x: obstacle.at, y: obstacle.y - Math.sign(frame.y - obstacle.y) * 0.25 }
          return <Fall key={event.racer} obstacle={obstacle} event={event} landing={landing} layout={layout} cam={cam} time={time} />
        })}
      </Fragment>
    })}
  </>
}

// Dust, bubbles and snow kicked up behind an animal, worked out from where it was a moment ago.
const TRAIL_STEP = 90
function Trail({ race, layout, cam, time }: Scene & { race: Race }) {
  const { unit, lat, sport, lanes, height, mid } = layout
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
        left = mid + before.y * lat + wobble * 0.22 * unit
        top = height - (before.x - cam) * unit + (1.3 + age * 1.6) * unit
        size = (0.5 + age * 0.7) * unit
      } else {
        const behind = sport === 'Racing' ? 0.9 : 1.5
        left = (before.x - cam - behind) * unit
        size = (sport === 'Racing' ? 0.45 + age * 0.9 : 0.25 + age * 0.15) * unit * (sport === 'Racing' ? lanes[lane].scale : 1)
        top = sport === 'Racing'
          ? lanes[lane].y - (0.35 + age * 0.7) * unit
          : mid - before.y * lat + wobble * 0.22 * unit - age * 2.2 * unit
      }
      bits.push(<i key={`${racer}-${k}`} className="race-puff" data-sport={sport}
        style={vars({ left: dp(left), top: dp(top), width: dp(size), height: dp(size), opacity: dp(0.6 * (1 - age)), zIndex: sport === 'Racing' ? 90 + lane * 10 : 90 })} />)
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
  const { unit, width, height } = layout
  const frame: Frame = { width, height, unit, cam }
  const x = (pos: number) => (pos - cam) * unit
  return <>
    <Strip viewBox="0 0 800 400" meters={38} factor={0.1} frame={frame} edge="top" across={height}>{CAVE.rays}</Strip>
    <Strip viewBox="0 0 800 130" meters={40} factor={0.2} frame={frame} edge="top" across={height * 0.15}>{CAVE.farTop}</Strip>
    <Strip viewBox="0 0 800 130" meters={40} factor={0.2} frame={frame} edge="bottom" across={height * 0.15}>{CAVE.farBottom}</Strip>
    <Strip viewBox="0 0 800 190" meters={34} factor={0.5} frame={frame} edge="top" across={height * 0.19}>{CAVE.nearTop}</Strip>
    <Strip viewBox="0 0 800 190" meters={34} factor={0.5} frame={frame} edge="bottom" across={height * 0.19}>{CAVE.nearBottom}</Strip>
    <div className="race-gate" data-kind="start" style={vars({ left: px(x(START + BODY) - 0.4 * unit), top: 0, height: '100%', width: px(0.8 * unit) })}><b>START</b></div>
    <div className="race-gate" data-kind="finish" style={vars({ left: px(x(LENGTH) - 0.7 * unit), top: 0, height: '100%', width: px(1.4 * unit), '--u': px(unit * 0.7) })}><b>FINISH</b></div>
  </>
}

const HOLD_COLORS = ['#ff7aa8', '#ffd447', '#59c9ff', '#8fe07a']
// Handholds scattered over the face. They are only there to show the climbers moving, so they are not arranged in columns.
const HOLDS = (() => {
  let state = 29
  const random = () => (state = (state * 16807) % 2147483647) / 2147483647
  return <>
    {Array.from({ length: 35 }, (_, k) => {
      const col = k % 5
      const row = Math.floor(k / 5)
      const x = 40 + col * 80 + (row % 2) * 24 + (random() - 0.5) * 44
      const y = 24 + row * 46 + (random() - 0.5) * 26
      return <g key={k} transform={`translate(${dp(x)} ${dp(y)}) rotate(${dp((random() - 0.5) * 50)})`}>
        <ellipse rx="6.5" ry="5" fill={HOLD_COLORS[(col * 3 + row * 2 + Math.floor(random() * 3)) % HOLD_COLORS.length]} stroke="#0004" strokeWidth="1.2" />
        <ellipse cx="-1.6" cy="-1.6" rx="2.4" ry="1.4" fill="#fff" opacity=".55" />
      </g>
    })}
  </>
})()

function Tent({ color, width }: { color: string; width: number }) {
  return <svg className="race-art" viewBox="0 0 100 70" style={{ width, height: width * 0.7 }} aria-hidden="true">
    <path d="M6 66L50 8L94 66Z" fill={color} stroke="#0005" strokeWidth="2.4" strokeLinejoin="round" />
    <path d="M50 8L50 66L34 66Z" fill="#0002" />
    <path d="M50 34L66 66H34Z" fill="#2a2a3a" />
    <path d="M50 8V0M50 2H64L58 6L64 10H50" stroke="#4a3a2a" strokeWidth="2" fill="#ffd447" strokeLinejoin="round" />
  </svg>
}

function ClimbingScenery({ layout, cam }: Scene) {
  const { unit, width, height, face } = layout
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
      <Strip viewBox="0 0 400 330" meters={tile / unit} factor={1} frame={frame} vertical across={face.width} offset={face.left} backdrop="#857a72">{WALL}</Strip>
      <div className="race-snow" style={vars({ left: px(face.left), width: px(face.width), height: px(total), translate: `0 ${px(place(LENGTH + 10))}` })} />
      <Strip viewBox="0 0 400 330" meters={tile / unit} factor={1} frame={frame} vertical across={face.width} offset={face.left}>{HOLDS}</Strip>
      <div className="race-edge" style={vars({ left: px(face.left), width: px(face.width) })} />
    </div>
    {summit > -unit && <div className="race-ridge" style={vars({ left: px(face.left), width: px(face.width), top: px(summit - 0.5 * unit), height: px(0.9 * unit) })} />}
    {camp < height + 6 * unit && <>
      <div className="race-camp" style={vars({ top: px(camp), left: px(face.left), width: px(face.width) })} />
      {[[0.9, '#e0413f', 4.4], [12.6, '#3f72e0', 3.6]].map(([where, color, size]) =>
        <div key={where as number} className="race-tent" style={vars({ left: px(face.left + (where as number) * unit), top: px(camp - (size as number) * 0.7 * unit + 0.4 * unit) })}>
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

// Where an animal is on the screen. Runners keep to their lane; swimmers and climbers go wherever the course has taken them across the cave or the mountain.
function anchorOf(layout: Layout, racer: number, lane: number, frame: RacerFrame, cam: number, time: number) {
  const { sport, unit, lat, height, lanes, mid, face } = layout
  if (sport === 'Racing') return { x: (frame.x - cam) * unit, y: lanes[lane].y }
  if (sport === 'Swimming') {
    return { x: (frame.x - cam) * unit, y: mid - frame.y * lat + Math.sin(time / 260 + racer * 1.7) * 0.12 * unit }
  }
  const reach = 1.25 * unit
  const side = mid + frame.y * lat + Math.sin(time / 300 + racer) * 0.06 * unit
  return { x: clamp(side, face.left + reach, face.left + face.width - reach), y: height - (frame.x - cam) * unit }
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
  const anchors = layout ? frames.map((frame, racer) => anchorOf(layout, racer, race.lanes[racer], frame, cam, time)) : []
  // Runners overlap by lane. Swimmers and climbers overlap by how far down the screen they are, so the lower animal is in front.
  const depths = anchors.map((anchor, racer) => sport === 'Racing' ? 100 + race.lanes[racer] * 10 : 100 + anchors.filter(other => other.y < anchor.y).length)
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
        {sport === 'Racing'
          ? race.course.map(obstacle => race.lanes.map((lane, racer) =>
            <Hazard key={`${racer}-${obstacle.id}`} {...scene} obstacle={obstacle} lane={lane} event={table[racer].get(obstacle.id)} racerX={frames[racer].x} />))
          : <OpenCourse {...scene} race={race} />}
        <Trail {...scene} race={race} />
        {result.field.map((entry, index) => <Racer key={index} index={index} lane={race.lanes[index]} entry={entry} frame={frames[index]}
          pose={poses[index]} layout={layout} anchor={anchors[index]} depth={depths[index]} place={done[index] ? frames[index].rank : undefined} render={renderAnimal} />)}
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
