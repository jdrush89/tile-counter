import { dailyRandom } from './daily-random.ts'
import { BODY_X, BODY_Y, CHANNEL, CLEAR, homeY, roam, type Hazard, type Home, type Roamed, type Wave } from './garden-roam.ts'

export type RaceSport = 'Racing' | 'Swimming' | 'Climbing'
export type Evade = 'jump' | 'slide'
export type ObstacleKind =
  | 'log' | 'rock' | 'hurdle' | 'branch' | 'thorns' | 'bees'
  | 'fish' | 'shark' | 'whirlpool'
  | 'rockslide' | 'snowfall' | 'drift'
export type RaceAction = 'wait' | 'run' | 'evade' | 'hit' | 'finish' | 'win'

export interface Obstacle {
  id: number
  kind: ObstacleKind
  at: number
  // How far across the course it sits, up in the cave or to the right on the mountain. Racing has lanes, so it is always 0.
  y: number
}

// Metres are measured along the course: left to right when running and swimming, upwards when climbing.
export interface RacerFrame {
  x: number
  // Where the animal is across the course. Only swimming and climbing leave room to move sideways; running stays in its lane.
  y: number
  vy: number
  action: RaceAction
  progress: number
  obstacle: number
  stride: number
  speed: number
  rank: number
}

export interface RaceEvent {
  at: number
  racer: number
  obstacle: number
  hit: boolean
}

export interface Race {
  sport: RaceSport
  // One set of obstacles that every animal meets.
  course: Obstacle[]
  // The lane each animal runs in. Swimmers and climbers have no lanes; this is only the order they line up at the start.
  lanes: number[]
  frames: RacerFrame[][]
  events: RaceEvent[]
  finishes: number[]
  winner: number
  duration: number
}

interface ObstacleSpec {
  sport: RaceSport
  // How a clean pass goes in a lane. Swimmers and climbers steer round instead.
  evade?: Evade
  // Half the length of the obstacle along the course and, where animals can go round it, half its width; and how high it is for a jump.
  reach: number
  wide: number
  height: number
  // How long a collision lasts, how much it slows the animal and for how many milliseconds.
  hit: number
  slow: number
  recover: number
  weight: number
  word: string
}

export const OBSTACLES: Record<ObstacleKind, ObstacleSpec> = {
  log: { sport: 'Racing', evade: 'jump', reach: 0.9, wide: 0, height: 1, hit: 850, slow: 0.3, recover: 1100, weight: 1, word: 'BONK!' },
  rock: { sport: 'Racing', evade: 'jump', reach: 1, wide: 0, height: 1.1, hit: 900, slow: 0.25, recover: 1200, weight: 1, word: 'THUD!' },
  hurdle: { sport: 'Racing', evade: 'jump', reach: 0.6, wide: 0, height: 1.2, hit: 600, slow: 0.4, recover: 800, weight: 1, word: 'CRASH!' },
  branch: { sport: 'Racing', evade: 'slide', reach: 1.1, wide: 0, height: 0, hit: 800, slow: 0.3, recover: 1000, weight: 1, word: 'WHAP!' },
  thorns: { sport: 'Racing', evade: 'jump', reach: 1.4, wide: 0, height: 0.9, hit: 1000, slow: 0.35, recover: 1500, weight: 2, word: 'OUCH!' },
  bees: { sport: 'Racing', evade: 'slide', reach: 1.3, wide: 0, height: 0, hit: 1000, slow: 0.25, recover: 1800, weight: 2, word: 'BZZZ!' },
  fish: { sport: 'Swimming', reach: 1.4, wide: 1.1, height: 0, hit: 700, slow: 0.45, recover: 1000, weight: 1.5, word: 'BLUB!' },
  shark: { sport: 'Swimming', reach: 2, wide: 0.9, height: 0, hit: 1100, slow: 0.2, recover: 1700, weight: 2, word: 'CHOMP!' },
  whirlpool: { sport: 'Swimming', reach: 1.4, wide: 2, height: 0, hit: 1200, slow: 0.2, recover: 2000, weight: 2, word: 'WHIRL!' },
  rockslide: { sport: 'Climbing', reach: 1.3, wide: 1.3, height: 0, hit: 1200, slow: 0.2, recover: 1700, weight: 2, word: 'CRUNCH!' },
  snowfall: { sport: 'Climbing', reach: 1.2, wide: 1.2, height: 0, hit: 950, slow: 0.3, recover: 1600, weight: 1.5, word: 'FLUMP!' },
  drift: { sport: 'Climbing', reach: 1.5, wide: 0.8, height: 0, hit: 1100, slow: 0.4, recover: 1500, weight: 1, word: 'SPLAT!' },
}

export const RACE_SPORTS = ['Racing', 'Swimming', 'Climbing'] as const
export const isRaceSport = (sport: string): sport is RaceSport => (RACE_SPORTS as readonly string[]).includes(sport)

export const RACE_STEP_MS = 20
export const GO_MS = 2000
export const START = 4
export const LENGTH = 80
export const JUMP_HEIGHT = 2.8
// Half the length of an animal, in metres.
export const BODY = 1.2
const RUN_MS = 9200
const SETTLE_MS = 2400
const RAMP_MS = 700
const COAST_MS = 1200
const SURGE = 0.06
const GAP_MS = 350
const GAP_SPREAD_MS = 200
const COUNT = 8
// Swimming and climbing: how many hazards share the course and how far apart they are, and how little animals may overlap before a staging is thrown out.
const OPEN_COUNT = 8
const OPEN_GAP = 7.5
const OPEN_ATTEMPTS = 12
const OPEN_TOLERANCE = 2
const MAX_SPREAD = 15
const HORIZON_MS = 60_000

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
const unit = (value: number) => clamp(value, 0, 1)
const smooth = (value: number) => value * value * (3 - 2 * value)
const round = (value: number) => Math.round(value * 1000) / 1000

// How far either side of a lane obstacle the evasion carries on, so the animal is clear of it while its whole body passes.
export const span = (kind: ObstacleKind) => OBSTACLES[kind].reach + 2

// Where a swimmer or climber is when it first touches a hazard it runs into, short of the hazard's middle.
export const trigger = (kind: ObstacleKind) => 0.8 * (OBSTACLES[kind].reach + BODY_X)

// How far from the middle of the cave or mountain a hazard may sit and still leave animals room to go round it on either side.
const roomFor = (kind: ObstacleKind) => CHANNEL - (OBSTACLES[kind].wide + BODY_Y + CLEAR + 1.5)

// How far apart two hazards next to each other need to be for an animal that has just got round one to be able to reach the other.
const needFor = (kind: ObstacleKind) => OBSTACLES[kind].wide + BODY_Y + CLEAR - 0.8

export function evadePose(evade: Evade, progress: number) {
  const p = unit(progress)
  if (evade === 'jump') return { lift: JUMP_HEIGHT * 4 * p * (1 - p), duck: 0, tilt: -16 * Math.cos(Math.PI * p) }
  const duck = smooth(unit(Math.min(p, 1 - p) / 0.12))
  return { lift: 0, duck, tilt: -8 * duck }
}

export function hitPose(kind: ObstacleKind, progress: number) {
  const p = unit(progress)
  const left = 1 - p
  const arc = 4 * p * (1 - p)
  const none = { lift: 0, spin: 0, tilt: 0, squash: 1, scale: 1, shake: 0, flash: false }
  switch (kind) {
    case 'log': case 'rock': case 'hurdle': case 'branch':
      return { ...none, lift: 1.4 * arc, spin: 360 * smooth(p), flash: p < 0.25 }
    case 'thorns':
      return { ...none, lift: 1.5 * Math.abs(Math.sin(p * Math.PI * 2.5)) * left, shake: Math.sin(p * 44) * 0.14 * left, flash: p < 0.45 }
    case 'bees':
      return { ...none, tilt: Math.sin(p * 36) * 14 * left, shake: Math.sin(p * 52) * 0.12 * left, flash: p < 0.5 }
    case 'fish':
      return { ...none, tilt: -22 * Math.sin(p * Math.PI), shake: Math.sin(p * 30) * 0.1 * left, flash: p < 0.3 }
    case 'shark':
      return { ...none, lift: 0.8 * arc, spin: 540 * smooth(p), flash: p < 0.35 }
    case 'whirlpool':
      return { ...none, spin: 900 * p, scale: 1 - 0.35 * Math.sin(p * Math.PI), flash: false }
    case 'rockslide':
      return { ...none, squash: 1 - 0.5 * Math.sin(Math.min(1, p * 2.5) * Math.PI / 2) * left ** 0.5, shake: Math.sin(p * 40) * 0.1 * left, flash: p < 0.4 }
    case 'snowfall':
      return { ...none, squash: 1 - 0.3 * Math.sin(Math.min(1, p * 2) * Math.PI / 2) * left ** 0.5, scale: 1 - 0.1 * left, flash: false }
    default:
      return { ...none, tilt: 12 * Math.sin(p * 18) * left, shake: Math.sin(p * 26) * 0.08 * left, flash: p < 0.2 }
  }
}

function shuffle<T>(list: T[], random: () => number) {
  for (let index = list.length - 1; index > 0; index--) {
    const swap = Math.floor(random() * (index + 1));
    [list[index], list[swap]] = [list[swap], list[index]]
  }
  return list
}

const kindsOf = (sport: RaceSport) => (Object.keys(OBSTACLES) as ObstacleKind[]).filter(kind => OBSTACLES[kind].sport === sport)

// The obstacles in a lane race are spaced so each can be jumped or ducked and cleared before the next.
function makeCourse(sport: RaceSport, random: () => number): Obstacle[] {
  const kinds = kindsOf(sport)
  const course: Obstacle[] = []
  let bag: ObstacleKind[] = []
  let at = 14 + random() * 1.5
  for (let id = 0; id < COUNT; id++) {
    if (!bag.length) {
      bag = shuffle([...kinds], random)
      if (bag[0] === course.at(-1)?.kind) bag.push(bag.shift()!)
    }
    const kind = bag.shift()!
    const previous = course.at(-1)
    if (previous) at = previous.at + Math.max(span(previous.kind) + span(kind) + 0.3, 6.6 + random() * 0.9)
    course.push({ id, kind, at: round(at), y: 0 })
  }
  return course
}

// Swimmers and climbers share the course, so each hazard sits at one spot in it. They zig-zag from one side to the other,
// which leaves room to go round each one, and never so near a wall that there is no room to pass on that side.
function makeOpenCourse(sport: RaceSport, random: () => number): Obstacle[] {
  const kinds = kindsOf(sport)
  const course: Obstacle[] = []
  let bag: ObstacleKind[] = []
  let side = random() < 0.5 ? 1 : -1
  for (let id = 0; id < OPEN_COUNT; id++) {
    if (!bag.length) {
      bag = shuffle([...kinds], random)
      if (bag[0] === course.at(-1)?.kind) bag.push(bag.shift()!)
    }
    const kind = bag.shift()!
    const room = roomFor(kind)
    if (random() < 0.8) side = -side
    const y = clamp(side * (1 + random() * 3.2), -room, room)
    course.push({ id, kind, at: round(15 + id * OPEN_GAP + (random() - 0.5) * 0.8), y: round(y) })
  }
  return course
}

interface Plan {
  hits: ReadonlySet<number>
  phase: number
  period: number
  place: number
}

// Faster animals meet fewer of the hazards; the slowest are caught by two or three. Later attempts ask for fewer.
const wantedHits = (place: number, roll: number, attempt: number) =>
  (place === 1 ? (roll < 0.4 ? 1 : 0) : place === 2 ? 1 : place === 3 ? 1 + Number(roll < 0.5) : 2 + Number(roll < 0.5)) - Math.floor(attempt / 4)

function pickHits(wanted: number, pool: { id: number; weight: number }[], random: () => number) {
  const hits = new Set<number>()
  for (let pick = 0; pick < wanted && pool.length; pick++) {
    let remaining = random() * pool.reduce((sum, entry) => sum + entry.weight, 0)
    const chosen = pool.find(entry => (remaining -= entry.weight) < 0) ?? pool[pool.length - 1]
    hits.add(chosen.id)
    pool = pool.filter(entry => Math.abs(entry.id - chosen.id) > 1)
  }
  return hits
}

const pacing = (place: number, random: () => number): Plan => ({ hits: new Set(), phase: random() * 2 * Math.PI, period: 2400 + random() * 1600, place })

function planFor(place: number, course: readonly Obstacle[], random: () => number, attempt: number): Plan {
  const wanted = wantedHits(place, random(), attempt)
  const hits = pickHits(wanted, course.map(obstacle => ({ id: obstacle.id, weight: OBSTACLES[obstacle.kind].weight })), random)
  return { ...pacing(place, random), hits }
}

// Where a hazard an animal is set to run into sits: on the line that animal is following, give or take a little, so it only has to carry on.
const lineFor = (obstacle: Obstacle, home: Home) => clamp(homeY(home, obstacle.at - trigger(obstacle.kind) - START), -roomFor(obstacle.kind), roomFor(obstacle.kind))

// With a shared course a hazard is run into by one animal at most. The slowest animals choose first, and nobody picks a hazard next to
// one that is already taken unless the two sit far enough apart for an animal to get round one and reach the other.
function openPlans(places: readonly number[], course: readonly Obstacle[], homes: readonly Home[], random: () => number, attempt: number) {
  const spots = new Map<number, number>()
  const plans: Plan[] = []
  const slowestFirst = places.map((place, index) => ({ place, index })).sort((a, b) => b.place - a.place || a.index - b.index)
  for (const { place, index } of slowestFirst) {
    const wanted = wantedHits(place, random(), attempt)
    const pool = course.filter(obstacle => !spots.has(obstacle.id) && [obstacle.id - 1, obstacle.id + 1].every(next => {
      const other = spots.get(next)
      return other === undefined || Math.abs(lineFor(obstacle, homes[index]) - other) >= Math.max(needFor(obstacle.kind), needFor(course[next].kind)) + 1
    })).map(obstacle => ({ id: obstacle.id, weight: OBSTACLES[obstacle.kind].weight }))
    const hits = pickHits(wanted, pool, random)
    hits.forEach(id => spots.set(id, lineFor(course[id], homes[index])))
    plans[index] = { ...pacing(place, random), hits }
  }
  return plans
}

// The hazards an animal is set to run into are put on its line. The ones either side of those are kept off that line,
// so an animal that has just got round one can still reach the other.
function settle(course: readonly Obstacle[], plans: readonly Plan[], homes: readonly Home[], random: () => number): Obstacle[] {
  const hit = (id: number) => plans.some(plan => plan.hits.has(id))
  const placed = course.map(obstacle => {
    const racer = plans.findIndex(plan => plan.hits.has(obstacle.id))
    if (racer < 0) return obstacle
    const room = roomFor(obstacle.kind)
    return { ...obstacle, y: round(clamp(lineFor(obstacle, homes[racer]) + (random() * 2 - 1) * 0.5, -room, room)) }
  })
  return placed.map(obstacle => {
    if (hit(obstacle.id)) return obstacle
    const anchors = [placed[obstacle.id - 1], placed[obstacle.id + 1]].filter(other => other && hit(other.id))
    const need = needFor(obstacle.kind)
    const room = roomFor(obstacle.kind)
    const fits = (y: number) => anchors.every(other => Math.abs(y - other.y) >= need)
    if (!anchors.length || fits(obstacle.y)) return obstacle
    const options = anchors.flatMap(other => [other.y - need - random() * 0.6, other.y + need + random() * 0.6])
      .filter(y => Math.abs(y) <= room && fits(y)).sort((a, b) => Math.abs(a - obstacle.y) - Math.abs(b - obstacle.y))
    return options.length ? { ...obstacle, y: round(options[0]) } : obstacle
  })
}

interface Run {
  finish: number
  frames: RacerFrame[]
  events: RaceEvent[]
}

// How an animal moves along the course. Swimmers and climbers have no evasions to perform; they just carry on until a hazard they are set to hit.
function simulate(course: readonly Obstacle[], plan: Plan, racer: number, cruise: number, steps: number, record: boolean, open: boolean): Run {
  const frames: RacerFrame[] = []
  const events: RaceEvent[] = []
  const dt = RACE_STEP_MS / 1000
  let x = START
  let action: RaceAction = 'wait'
  let next = 0
  let current: Obstacle | undefined
  let began = 0
  let logged = false
  let penalty: ObstacleSpec | undefined
  let penaltyAt = 0
  let finishAt = Infinity
  let stride = 0
  let progress = 0

  for (let step = 0; step <= steps; step++) {
    const time = step * RACE_STEP_MS
    if (!record && finishAt !== Infinity) break
    if (time >= GO_MS && finishAt === Infinity) {
      if (x >= LENGTH) {
        finishAt = time
        action = plan.place === 1 ? 'win' : 'finish'
        current = undefined
        progress = 0
      } else {
        if (action === 'wait') action = 'run'
        if (action === 'evade' && current) {
          const half = span(current.kind)
          progress = (x - (current.at - half)) / (2 * half)
          if (!logged && x >= current.at) {
            logged = true
            events.push({ at: time, racer, obstacle: current.id, hit: false })
          }
          if (progress >= 1) [action, current, progress] = ['run', undefined, 0]
        } else if (action === 'hit' && current) {
          progress = (time - began) / OBSTACLES[current.kind].hit
          const upcoming = course[next]
          // A stumble in a lane never carries on into the next obstacle's approach.
          if (progress >= 1 || (!open && upcoming && x >= upcoming.at - span(upcoming.kind))) [action, current, progress] = ['run', undefined, 0]
        }
        if (open) while (course[next] && !plan.hits.has(course[next].id) && x >= course[next].at) next++
        const target = course[next]
        if (action === 'run' && target) {
          const spec = OBSTACLES[target.kind]
          if (plan.hits.has(target.id)) {
            if (x >= target.at - (open ? trigger(target.kind) : spec.reach + BODY)) {
              [action, current, began, progress, penalty, penaltyAt] = ['hit', target, time, 0, spec, time]
              events.push({ at: time, racer, obstacle: target.id, hit: true })
              next++
            }
          } else if (!open && x >= target.at - span(target.kind)) {
            [action, current, logged, progress] = ['evade', target, false, 0]
            next++
          }
        }
      }
    }

    let speed = 0
    if (time >= GO_MS) {
      const run = time - GO_MS
      const ramp = Math.min(1, run / RAMP_MS)
      speed = cruise * ramp * (2 - ramp) * (1 + SURGE * Math.sin(plan.phase + run / plan.period * 2 * Math.PI))
      if (penalty) {
        const age = (time - penaltyAt) / penalty.recover
        if (age < 1) speed *= penalty.slow + (1 - penalty.slow) * smooth(age)
      }
      if (finishAt !== Infinity) speed *= Math.max(0, 1 - (time - finishAt) / COAST_MS)
    }
    if (record) {
      frames.push({
        x: round(x), y: 0, vy: 0, action, progress: round(unit(progress)), obstacle: action === 'evade' || action === 'hit' ? current?.id ?? -1 : -1,
        stride: round(stride), speed: round(speed), rank: 0,
      })
    }
    x += speed * dt
    stride += speed * dt
  }
  return { finish: finishAt, frames, events }
}

// The cruising speed that brings an animal over the line at the time its final place calls for, hazards and all.
function solve(course: readonly Obstacle[], plan: Plan, target: number, open: boolean) {
  let low = 2
  let high = 20
  for (let pass = 0; pass < 34; pass++) {
    const middle = (low + high) / 2
    if (simulate(course, plan, 0, middle, HORIZON_MS / RACE_STEP_MS, false, open).finish > target) low = middle
    else high = middle
  }
  return high
}

// `places` holds each animal's final place (1 is the winner); the race is staged so everyone finishes in that order.
export function createRace(sport: RaceSport, places: readonly number[], seed: string): Race {
  const random = dailyRandom(`race:${sport}:${seed}`)
  const open = sport !== 'Racing'
  const course = open ? makeOpenCourse(sport, random) : makeCourse(sport, random)
  const lanes = shuffle(places.map((_, index) => index), random)
  const order = places.map((place, index) => ({ place, index })).sort((a, b) => a.place - b.place || a.index - b.index)
  const targets: number[] = []
  let line = GO_MS + RUN_MS
  order.forEach(({ index }, rank) => {
    if (rank) line += GAP_MS + random() * GAP_SPREAD_MS
    targets[index] = Math.round(line / RACE_STEP_MS) * RACE_STEP_MS
  })
  const duration = Math.max(...targets) + SETTLE_MS
  const steps = duration / RACE_STEP_MS

  const pack = waveFor(random, 0.6, 0.5, 30, 14)
  const homes: Home[] = open ? lanes.map(slot => ({ slot, pack, own: waveFor(random, 0.8, 0.8, 18, 12) })) : []

  // Several ways of staging the same result are tried, and the one that looks best is kept: every hit a real collision and every clean pass a clear one,
  // with the animals never far apart along the course and, when they share it, never on top of each other.
  let runs: Run[] = []
  let roamed: Roamed | undefined
  let staged = course
  let cheapest = Infinity
  for (let attempt = 0; attempt < (open ? OPEN_ATTEMPTS : 16) && cheapest > (open ? OPEN_TOLERANCE : MAX_SPREAD); attempt++) {
    const plans = open ? openPlans(places, course, homes, random, attempt) : places.map(place => planFor(place, course, random, attempt))
    const trial = plans.map((plan, index) => simulate(course, plan, index, solve(course, plan, targets[index], open), steps, true, open))
    const placed = open ? settle(course, plans, homes, random) : course
    const spread = Math.max(...Array.from({ length: steps + 1 }, (_, step) => {
      if (step * RACE_STEP_MS < GO_MS) return 0
      const spots = trial.map(run => run.frames[step].x)
      return Math.max(...spots) - Math.min(...spots)
    }))
    let cost = spread
    let paths: Roamed | undefined
    if (open) {
      const hazards: Hazard[] = placed.map(({ id, kind, at, y }) => ({ id, at, y, reach: OBSTACLES[kind].reach, wide: OBSTACLES[kind].wide, trigger: trigger(kind) }))
      const movers = trial.map((run, index) => ({ home: homes[index], hits: plans[index].hits, frames: run.frames }))
      paths = roam(hazards, movers, START, GO_MS / RACE_STEP_MS, RACE_STEP_MS)
      cost = Math.max(0, spread - MAX_SPREAD) + paths.faults * 10 + paths.crowding
    }
    if (cost < cheapest) [runs, roamed, staged, cheapest] = [trial, paths, placed, cost]
  }
  if (roamed) {
    const { y, vy } = roamed
    runs.forEach((run, racer) => run.frames.forEach((frame, step) => { [frame.y, frame.vy] = [round(y[racer][step]), round(vy[racer][step])] }))
  }

  const frames = Array.from({ length: steps + 1 }, (_, step) => {
    const time = step * RACE_STEP_MS
    const standing = runs.map((run, index) => ({ index, done: run.finish <= time, key: run.finish <= time ? run.finish : -run.frames[step].x }))
    standing.sort((a, b) => a.done !== b.done ? (a.done ? -1 : 1) : a.key - b.key || a.index - b.index)
    standing.forEach(({ index }, rank) => { runs[index].frames[step].rank = rank + 1 })
    return runs.map(run => run.frames[step])
  })
  return {
    sport, course: staged, lanes, frames, duration, winner: order[0].index,
    events: [...runs.flatMap(run => run.events), ...(open ? nearMisses(staged, runs) : [])].sort((a, b) => a.at - b.at || a.racer - b.racer),
    finishes: runs.map(run => run.finish),
  }
}

// An animal that sweeps past a hazard without touching it still sets it off: the shark lunges, the fish dart away.
function nearMisses(course: readonly Obstacle[], runs: readonly Run[]): RaceEvent[] {
  return runs.flatMap((run, racer) => course.flatMap(({ id, kind, at, y }) => {
    const step = run.frames.findIndex(frame => frame.x >= at)
    if (step < 1 || run.events.some(event => event.obstacle === id)) return []
    return Math.abs(run.frames[step].y - y) <= OBSTACLES[kind].wide + BODY_Y + 2 ? [{ at: step * RACE_STEP_MS, racer, obstacle: id, hit: false }] : []
  }))
}

function waveFor(random: () => number, sway: number, extra: number, period: number, spread: number): Wave {
  return { sway: sway + random() * extra, period: period + random() * spread, phase: random() * 2 * Math.PI }
}
