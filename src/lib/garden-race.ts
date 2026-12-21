import { dailyRandom } from './daily-random.ts'

export type RaceSport = 'Racing' | 'Swimming' | 'Climbing'
export type Evade = 'jump' | 'slide' | 'rise' | 'dive' | 'sidestep'
export type ObstacleKind =
  | 'log' | 'rock' | 'hurdle' | 'branch' | 'thorns' | 'bees'
  | 'fish' | 'shark' | 'whirlpool'
  | 'rockslide' | 'snowfall' | 'drift'
export type RaceAction = 'wait' | 'run' | 'evade' | 'hit' | 'finish' | 'win'

export interface Obstacle {
  id: number
  kind: ObstacleKind
  at: number
  evade: Evade
  // Up or right for a dodge around the obstacle, down or left otherwise.
  side: 1 | -1
}

// Metres are measured along the course: left to right when running and swimming, upwards when climbing.
export interface RacerFrame {
  x: number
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
  course: Obstacle[]
  lanes: number[]
  frames: RacerFrame[][]
  events: RaceEvent[]
  finishes: number[]
  winner: number
  duration: number
}

interface ObstacleSpec {
  sport: RaceSport
  evade: Evade
  // Half the length of the obstacle along the course, and how high it is for a jump.
  reach: number
  height: number
  // How long a collision lasts, how much it slows the animal and for how many milliseconds.
  hit: number
  slow: number
  recover: number
  weight: number
  word: string
}

export const OBSTACLES: Record<ObstacleKind, ObstacleSpec> = {
  log: { sport: 'Racing', evade: 'jump', reach: 0.9, height: 1, hit: 850, slow: 0.3, recover: 1100, weight: 1, word: 'BONK!' },
  rock: { sport: 'Racing', evade: 'jump', reach: 1, height: 1.1, hit: 900, slow: 0.25, recover: 1200, weight: 1, word: 'THUD!' },
  hurdle: { sport: 'Racing', evade: 'jump', reach: 0.6, height: 1.2, hit: 600, slow: 0.4, recover: 800, weight: 1, word: 'CRASH!' },
  branch: { sport: 'Racing', evade: 'slide', reach: 1.1, height: 0, hit: 800, slow: 0.3, recover: 1000, weight: 1, word: 'WHAP!' },
  thorns: { sport: 'Racing', evade: 'jump', reach: 1.4, height: 0.9, hit: 1000, slow: 0.35, recover: 1500, weight: 2, word: 'OUCH!' },
  bees: { sport: 'Racing', evade: 'slide', reach: 1.3, height: 0, hit: 1000, slow: 0.25, recover: 1800, weight: 2, word: 'BZZZ!' },
  fish: { sport: 'Swimming', evade: 'rise', reach: 1.2, height: 0, hit: 700, slow: 0.45, recover: 1000, weight: 1.5, word: 'BLUB!' },
  shark: { sport: 'Swimming', evade: 'dive', reach: 1.6, height: 0, hit: 1100, slow: 0.2, recover: 1700, weight: 2, word: 'CHOMP!' },
  whirlpool: { sport: 'Swimming', evade: 'rise', reach: 1.3, height: 0, hit: 1200, slow: 0.2, recover: 2000, weight: 2, word: 'WHIRL!' },
  rockslide: { sport: 'Climbing', evade: 'sidestep', reach: 0.9, height: 0, hit: 1200, slow: 0.2, recover: 1700, weight: 2, word: 'CRUNCH!' },
  snowfall: { sport: 'Climbing', evade: 'sidestep', reach: 0.8, height: 0, hit: 950, slow: 0.3, recover: 1600, weight: 1.5, word: 'FLUMP!' },
  drift: { sport: 'Climbing', evade: 'sidestep', reach: 1.4, height: 0, hit: 1100, slow: 0.4, recover: 1500, weight: 1, word: 'SPLAT!' },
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
const MAX_SPREAD = 15
const HORIZON_MS = 60_000

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
const unit = (value: number) => clamp(value, 0, 1)
const smooth = (value: number) => value * value * (3 - 2 * value)
const round = (value: number) => Math.round(value * 1000) / 1000

// How far either side of an obstacle the evasion carries on, so the animal is clear of it while its whole body passes.
export const span = (kind: ObstacleKind) => OBSTACLES[kind].reach + (['jump', 'slide'].includes(OBSTACLES[kind].evade) ? 2 : 2.4)

export function evadePose(evade: Evade, side: 1 | -1, progress: number) {
  const p = unit(progress)
  const ramp = (length: number) => smooth(unit(Math.min(p, 1 - p) / length))
  switch (evade) {
    case 'jump': return { lift: JUMP_HEIGHT * 4 * p * (1 - p), dodge: 0, duck: 0, tilt: -16 * Math.cos(Math.PI * p) }
    case 'slide': {
      const duck = ramp(0.12)
      return { lift: 0, dodge: 0, duck, tilt: -8 * duck }
    }
    default: return { lift: 0, dodge: side * ramp(0.16), duck: 0, tilt: -side * 16 * Math.cos(Math.PI * p) }
  }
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

function makeCourse(sport: RaceSport, random: () => number): Obstacle[] {
  const kinds = (Object.keys(OBSTACLES) as ObstacleKind[]).filter(kind => OBSTACLES[kind].sport === sport)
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
    const side: 1 | -1 = random() < 0.5 ? 1 : -1
    const evade: Evade = sport === 'Swimming' ? (side === 1 ? 'rise' : 'dive') : OBSTACLES[kind].evade
    course.push({ id, kind, at: round(at), evade, side })
  }
  return course
}

interface Plan {
  hits: ReadonlySet<number>
  phase: number
  period: number
  place: number
}

// Faster animals meet fewer of the hazards; the slowest are caught by two or three.
function planFor(place: number, course: readonly Obstacle[], random: () => number, attempt: number): Plan {
  const roll = random()
  const wanted = place === 1 ? (roll < 0.4 ? 1 : 0) : place === 2 ? 1 : place === 3 ? 1 + Number(roll < 0.5) : 2 + Number(roll < 0.5)
  let pool = course.map(obstacle => ({ id: obstacle.id, weight: OBSTACLES[obstacle.kind].weight }))
  const hits = new Set<number>()
  for (let pick = 0; pick < wanted - Math.floor(attempt / 4) && pool.length; pick++) {
    let remaining = random() * pool.reduce((sum, entry) => sum + entry.weight, 0)
    const chosen = pool.find(entry => (remaining -= entry.weight) < 0) ?? pool[pool.length - 1]
    hits.add(chosen.id)
    pool = pool.filter(entry => Math.abs(entry.id - chosen.id) > 1)
  }
  return { hits, phase: random() * 2 * Math.PI, period: 2400 + random() * 1600, place }
}

interface Run {
  finish: number
  frames: RacerFrame[]
  events: RaceEvent[]
}

function simulate(course: readonly Obstacle[], plan: Plan, racer: number, cruise: number, steps: number, record: boolean): Run {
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
          // A stumble never carries on into the next obstacle's approach.
          if (progress >= 1 || (upcoming && x >= upcoming.at - span(upcoming.kind))) [action, current, progress] = ['run', undefined, 0]
        }
        const target = course[next]
        if (action === 'run' && target) {
          const spec = OBSTACLES[target.kind]
          if (plan.hits.has(target.id)) {
            if (x >= target.at - spec.reach - BODY) {
              [action, current, began, progress, penalty, penaltyAt] = ['hit', target, time, 0, spec, time]
              events.push({ at: time, racer, obstacle: target.id, hit: true })
              next++
            }
          } else if (x >= target.at - span(target.kind)) {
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
        x: round(x), action, progress: round(unit(progress)), obstacle: action === 'evade' || action === 'hit' ? current?.id ?? -1 : -1,
        stride: round(stride), speed: round(speed), rank: 0,
      })
    }
    x += speed * dt
    stride += speed * dt
  }
  return { finish: finishAt, frames, events }
}

// The cruising speed that brings an animal over the line at the time its final place calls for, hazards and all.
function solve(course: readonly Obstacle[], plan: Plan, target: number) {
  let low = 2
  let high = 20
  for (let pass = 0; pass < 34; pass++) {
    const middle = (low + high) / 2
    if (simulate(course, plan, 0, middle, HORIZON_MS / RACE_STEP_MS, false).finish > target) low = middle
    else high = middle
  }
  return high
}

// `places` holds each animal's final place (1 is the winner); the race is staged so everyone finishes in that order.
export function createRace(sport: RaceSport, places: readonly number[], seed: string): Race {
  const random = dailyRandom(`race:${sport}:${seed}`)
  const course = makeCourse(sport, random)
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

  let runs: Run[] = []
  let tightest = Infinity
  for (let attempt = 0; attempt < 16 && tightest > MAX_SPREAD; attempt++) {
    const plans = places.map(place => planFor(place, course, random, attempt))
    const trial = plans.map((plan, index) => simulate(course, plan, index, solve(course, plan, targets[index]), steps, true))
    const spread = Math.max(...Array.from({ length: steps + 1 }, (_, step) => {
      if (step * RACE_STEP_MS < GO_MS) return 0
      const spots = trial.map(run => run.frames[step].x)
      return Math.max(...spots) - Math.min(...spots)
    }))
    if (spread < tightest) [runs, tightest] = [trial, spread]
  }

  const frames = Array.from({ length: steps + 1 }, (_, step) => {
    const time = step * RACE_STEP_MS
    const standing = runs.map((run, index) => ({ index, done: run.finish <= time, key: run.finish <= time ? run.finish : -run.frames[step].x }))
    standing.sort((a, b) => a.done !== b.done ? (a.done ? -1 : 1) : a.key - b.key || a.index - b.index)
    standing.forEach(({ index }, rank) => { runs[index].frames[step].rank = rank + 1 })
    return runs.map(run => run.frames[step])
  })
  return {
    sport, course, lanes, frames, duration, winner: order[0].index,
    events: runs.flatMap(run => run.events).sort((a, b) => a.at - b.at || a.racer - b.racer),
    finishes: runs.map(run => run.finish),
  }
}
