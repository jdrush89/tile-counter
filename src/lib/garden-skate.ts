import { dailyRandom } from './daily-random.ts'

// The half-pipe, as shares of its width: a deck at each end, then curved transitions down to a flat bottom.
export const HALF_PIPE = { deck: 0.075, radius: 0.35, height: 0.225 } as const
// How far across each curved transition runs.
export const HALF_PIPE_DROP = Math.sqrt(HALF_PIPE.radius ** 2 - (HALF_PIPE.radius - HALF_PIPE.height) ** 2)

const clamp = (value: number, min = 0, max = 1) => Math.max(min, Math.min(max, value))
const ease = (t: number) => { const k = clamp(t); return k * k * (3 - 2 * k) }

// The surface at a share of the way across the pipe: its height in pipe widths, and its angle in radians,
// positive where it rises to the right.
export function halfPipeAt(share: number) {
  if (share < 0 || share > 1) return { height: 0, angle: 0 }
  const { deck, radius, height } = HALF_PIPE
  const edge = Math.min(share, 1 - share)
  if (edge <= deck) return { height, angle: 0 }
  const across = deck + HALF_PIPE_DROP - edge
  if (across <= 0) return { height: 0, angle: 0 }
  const below = Math.sqrt(radius ** 2 - across ** 2)
  const angle = Math.atan2(across, below)
  return { height: radius - below, angle: share < 0.5 ? -angle : angle }
}

// Where a skater at u is across the pipe, where -1 and 1 are the lips.
export const halfPipeShare = (u: number) => 0.5 + clamp(u, -1, 1) * (0.5 - HALF_PIPE.deck)
export const LIP_ANGLE = halfPipeAt(halfPipeShare(1) - 1e-9).angle

// Garden skaters swing back and forth: u = reach × sin(phase). Past ±1 they are in the air above a lip.
export const SKATE_PERIOD = 2.6
const AIR_RATE = 0.4
const PUMP = 1.8
const SETTLE = 1.6

// How far a skater swings once up to speed. Only good skaters clear the lips.
export const skateAmplitude = (skill: number) => 0.45 + 0.9 * clamp(skill, 0, 100) / 100

// Riders pump up to speed, then roll to a stop in the middle.
export function skateReach(skill: number, elapsed: number, duration: number) {
  return skateAmplitude(skill) * ease(Math.min(elapsed / PUMP, (duration - elapsed) / SETTLE))
}

// The phase moves more slowly in the air, so airs hang for a moment.
export const skatePhaseRate = (lift: number) => 2 * Math.PI / SKATE_PERIOD * (1 - (1 - AIR_RATE) * clamp(lift / 0.1))

export function skateSwing(phase: number, reach: number) {
  const u = reach * Math.sin(phase)
  const lift = Math.max(0, Math.abs(u) - 1)
  let air = -1
  if (lift > 0) {
    const out = Math.asin(1 / reach)
    const half = (phase % Math.PI + Math.PI) % Math.PI
    air = clamp((half - out) / (Math.PI - 2 * out))
  }
  return { u, lift, air, heading: Math.cos(phase) >= 0 ? 1 as const : -1 as const }
}

// A turn about the upright axis drawn side-on: the sprite narrows, flips and widens again. It never quite vanishes.
export function spinScale(facing: number, turns: number, progress: number) {
  const value = facing * Math.cos(Math.PI * turns * clamp(progress))
  return Math.abs(value) < 0.14 ? (value < 0 ? -0.14 : 0.14) : value
}

export interface SkateTrick { name: string; spin: number; roll: number; flip: number; grab?: boolean }
// Easiest first. Spins count half turns, rolls whole flips over, and flips whole turns of the board.
export const SKATE_TRICKS: readonly SkateTrick[] = [
  { name: 'Ollie', spin: 1, roll: 0, flip: 0 },
  { name: 'Nose grab', spin: 1, roll: 0, flip: 0, grab: true },
  { name: 'Kickflip', spin: 1, roll: 0, flip: 1 },
  { name: 'Indy grab', spin: 1, roll: 0, flip: 0, grab: true },
  { name: 'Double kickflip', spin: 1, roll: 0, flip: 2 },
  { name: 'Backflip', spin: 1, roll: 1, flip: 0 },
  { name: '540', spin: 3, roll: 0, flip: 0, grab: true },
  { name: 'McTwist', spin: 3, roll: 1, flip: 0, grab: true },
]

export interface SkateAir { at: number; length: number; side: 1 | -1; height: number; trick: number }
export interface SkateRun {
  skater: number
  // When they step onto the deck, drop in, and finish (on the far deck, or in a heap at the bottom).
  start: number
  drop: number
  end: number
  airs: SkateAir[]
  bail?: number
  score: number
}
export interface SkateContest { runs: SkateRun[]; scores: number[]; winner: number; finale: number; duration: number }

export const SKATE_INTRO_MS = 900
const WAIT_MS = 320
const DROP_MS = 220
const SWING_MS = 460
const DECK_MS = 260
const SCORE_MS = 560
const BAIL_MS = 700
const FINALE_MS = 2300
// The shape of a swing between the lips.
const SWING_REACH = 1.3
const SWING_OUT = Math.asin(1 / SWING_REACH)

// Each animal takes a turn with two airs. Places decide the scores, and the better the place, the bigger the airs and harder the tricks.
export function createSkateContest(places: readonly number[], seed: string): SkateContest {
  const random = dailyRandom(`skate:${seed}`)
  const order = places.map((_, index) => index)
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]]
  }
  const byPlace = places.map((_, index) => index).sort((a, b) => places[a] - places[b])
  const scores: number[] = []
  let previous = 0
  byPlace.forEach((index, rank) => {
    previous = rank ? previous - (2 + random() * 7) : 84 + random() * 12
    scores[index] = Math.round(previous * 10) / 10
  })
  const last = places.length
  let clock = SKATE_INTRO_MS
  const runs = order.map(skater => {
    const quality = last > 1 ? (last - places[skater]) / (last - 1) : 1
    const start = clock
    const drop = start + WAIT_MS
    let at = drop + DROP_MS + SWING_MS
    const bails = places[skater] === last ? random() < 0.65 : places[skater] === last - 1 && random() < 0.25
    const airs: SkateAir[] = [0, 1].map(turn => {
      const height = 0.1 + 0.12 * quality + 0.02 * random()
      const trick = Math.round(clamp(quality * 6 + turn * 1.2 + (random() - 0.5) * 1.6, 0, SKATE_TRICKS.length - 1))
      const air = { at, length: 540 + 1500 * height, side: turn ? -1 as const : 1 as const, height, trick }
      at += air.length + SWING_MS
      return air
    })
    const landed = airs[1].at + airs[1].length
    const end = bails ? landed + BAIL_MS : at + DECK_MS
    clock = end + SCORE_MS
    return { skater, start, drop, end, airs, ...(bails ? { bail: landed } : {}), score: scores[skater] }
  })
  return { runs, scores, winner: byPlace[0], finale: clock, duration: clock + FINALE_MS }
}

export interface SkaterFrame {
  // Share of the way across the pipe, height above the surface in pipe widths, and the surface angle in radians.
  share: number
  lift: number
  angle: number
  // The sprite's horizontal scale (its facing, squeezed mid-spin), a roll in degrees and the board's vertical flip.
  facing: number
  roll: number
  flip: number
  crouch: boolean
  fallen: boolean
  trick?: string
  // Where a board lost in a bail has landed, as a share across the pipe and a height above the surface.
  board?: { share: number; lift: number; spin: number }
}

const swingAt = (from: 1 | -1, progress: number) => -from * SWING_REACH * Math.sin(-SWING_OUT + 2 * SWING_OUT * clamp(progress))
// Right on a lip, the angle is the wall's rather than the deck's.
const on = (share: number, extra: Partial<SkaterFrame> = {}): SkaterFrame =>
  ({ share, lift: 0, angle: halfPipeAt(0.5 + (share - 0.5) * 0.99999).angle, facing: 1, roll: 0, flip: 1, crouch: false, fallen: false, ...extra })

export function skaterAt(run: SkateRun, time: number): SkaterFrame {
  const deck = HALF_PIPE.deck
  if (time < run.drop) return on(deck / 2)
  let t = time - run.drop
  if (t < DROP_MS) {
    const k = ease(t / DROP_MS)
    return { ...on(deck / 2 + deck / 2 * k), angle: LIP_ANGLE * -k }
  }
  t -= DROP_MS
  let from: 1 | -1 = -1
  let shown: string | undefined
  for (const [turn, air] of run.airs.entries()) {
    if (time < air.at) {
      const u = swingAt(from, t / SWING_MS)
      return on(halfPipeShare(u), { facing: -from, trick: t < 380 ? shown : undefined })
    }
    const p = (time - air.at) / air.length
    const trick = SKATE_TRICKS[air.trick]
    if (p < 1) {
      return on(halfPipeShare(air.side), {
        lift: air.height * 4 * p * (1 - p), facing: spinScale(air.side, trick.spin, ease(p)),
        roll: -air.side * 360 * trick.roll * ease(p), flip: Math.cos(2 * Math.PI * trick.flip * ease(p)),
        crouch: Boolean(trick.grab) && p > 0.2 && p < 0.8, trick: trick.name,
      })
    }
    const next = run.airs[turn + 1]
    if (run.bail !== undefined && !next) {
      const k = clamp((time - run.bail) / BAIL_MS)
      const slide = 1 - (1 - k) ** 2
      const lostBoard = { share: halfPipeShare(air.side) + air.side * deck * 0.5 * ease(k * 1.4), lift: 0.12 * Math.sin(Math.PI * clamp(k * 1.4)), spin: 720 * k }
      return on(halfPipeShare(air.side * (1 - slide)), {
        facing: -air.side, roll: k < 1 ? -air.side * 540 * slide : 0, fallen: k >= 1, trick: time - run.bail < 900 ? 'Bail!' : undefined, board: lostBoard,
      })
    }
    from = air.side
    t = time - air.at - air.length
    shown = trick.name
    if (next) continue
    if (t < SWING_MS) return on(halfPipeShare(swingAt(from, t / SWING_MS)), { facing: -from, trick: t < 380 ? shown : undefined })
    const k = ease((t - SWING_MS) / DECK_MS)
    const landing = halfPipeShare(-from)
    return { ...on(landing + (-from) * deck / 2 * k), angle: LIP_ANGLE * -from * (1 - k) }
  }
  return on(0.5)
}
