import { dailyRandom } from './daily-random.ts'

export type FightMove = 'jab' | 'slam' | 'haymaker'
export type FightAction = 'guard' | 'walk' | FightMove | 'hurt' | 'fly' | 'out' | 'win'
export type RingSide = 'back' | 'front' | 'left' | 'right'

// Ring coordinates: x runs left to right and z back to front, with the ropes at ±1 on both.
export interface FighterFrame {
  x: number
  z: number
  lift: number
  spin: number
  facing: 1 | -1
  action: FightAction
  progress: number
  walked: number
  out: boolean
}

export interface FightHit {
  at: number
  x: number
  z: number
  attacker: number
  target: number
  move: FightMove
  knockout: boolean
}

export interface FightKnockout {
  at: number
  landed: number
  fighter: number
  x: number
  z: number
}

export interface Fight {
  frames: FighterFrame[][]
  hits: FightHit[]
  knockouts: FightKnockout[]
  shakes: { at: number; side: RingSide }[]
  winner: number
  duration: number
}

export const FIGHT_STEP_MS = 20
export const MOVES = {
  jab: { ms: 420, hit: 220, reach: 0.5, push: 0.55 },
  slam: { ms: 640, hit: 360, reach: 0.56, push: 0.9 },
  haymaker: { ms: 900, hit: 500, reach: 0.54, push: 1.1 },
} as const

export const BELL_MS = 900
const FIRST_KO_MS = 4200
const KO_GAP_MS = 3100
const PREP_MS = 1500
const HURT_MS = 420
const FLIGHT_MS = 950
const CELEBRATE_MS = 3000
const WALK_SPEED = 0.8
const LIMIT = 0.86
const MIN_GAP = 0.34
const SLOT = 0.44
const LANE = 0.2

export const fightDuration = (fighters: number) => FIRST_KO_MS + KO_GAP_MS * Math.max(0, fighters - 2) + CELEBRATE_MS

// Time, lunge (in body widths), tilt (degrees), glove reach and glove raise (in body heights) at each keyframe of a move.
const POSES: Record<FightMove, readonly (readonly [number, number, number, number, number])[]> = {
  jab: [[0, 0, 0, 0, 0], [150, -0.07, -3, -0.35, 0], [220, 0.22, 5, 1, 0], [300, 0.12, 2, 0.55, 0], [420, 0, 0, 0, 0]],
  slam: [[0, 0, 0, 0, 0], [240, -0.2, -10, -0.2, 0.75], [360, 0.5, 16, 0.5, -0.05], [500, 0.26, 6, 0.3, 0], [640, 0, 0, 0, 0]],
  haymaker: [[0, 0, 0, 0, 0], [340, -0.3, -16, -0.9, 0.1], [500, 0.36, 18, 1.35, 0.15], [700, 0.2, 8, 0.8, 0.1], [900, 0, 0, 0, 0]],
}

export function movePose(move: FightMove, progress: number) {
  const keys = POSES[move]
  const time = Math.max(0, Math.min(1, progress)) * MOVES[move].ms
  const next = Math.max(1, keys.findIndex(key => key[0] >= time))
  const [t0, ...from] = keys[next - 1]
  const [t1, ...to] = keys[next]
  const mix = t1 === t0 ? 1 : (time - t0) / (t1 - t0)
  const [lunge, tilt, reach, raise] = from.map((value, index) => value + (to[index] - value) * mix)
  return { lunge, tilt, reach, raise }
}

export function hurtPose(progress: number) {
  const left = 1 - Math.max(0, Math.min(1, progress))
  return { shake: Math.sin(progress * 28) * left * 0.05, tilt: -14 * left, flash: left > 0.7 }
}

const BACK = { left: 28, right: 72 }
const FRONT = { left: 16, right: 84 }
export const ARENA = { width: 100, height: 78 } as const

// Where the back and front edges of the ring sit on a screen that is `height` units tall (the width is always 100).
export interface Camera {
  height: number
  back: number
  front: number
}

export const DEFAULT_CAMERA: Camera = { height: ARENA.height, back: 30, front: 66 }
const MAX_HEIGHT = 150

// Taller screens look down on the ring from higher up, which stretches it towards the viewer to fill the space.
export function cameraFor(aspect: number): Camera {
  const height = Math.max(ARENA.height, Math.min(MAX_HEIGHT, Math.round(aspect * 100)))
  const extra = height - ARENA.height
  return { height, back: DEFAULT_CAMERA.back + extra * 0.15, front: DEFAULT_CAMERA.front + extra * 0.85 }
}

// Screen position, in arena units, of a point of the ring, plus how big things look there.
export function project(x: number, z: number, lift = 0, camera: Camera = DEFAULT_CAMERA) {
  const depth = (z + 1) / 2
  const left = BACK.left + (FRONT.left - BACK.left) * depth
  const right = BACK.right + (FRONT.right - BACK.right) * depth
  const scale = 0.74 + 0.42 * depth
  const edge = Math.max(0, Math.min(1, (Math.max(Math.abs(x), Math.abs(z)) - 1) / 0.12))
  return {
    x: left + (right - left) * (x + 1) / 2,
    y: camera.back + (camera.front - camera.back) * depth + 3.5 * scale * edge - lift * 24 * scale,
    scale,
  }
}

interface Flight {
  from: readonly [number, number]
  to: readonly [number, number]
  height: number
  spin: number
  crossed: boolean
}

interface Body {
  x: number
  z: number
  vx: number
  vz: number
  facing: 1 | -1
  action: FightAction
  since: number
  move: FightMove
  target: number
  knockout: boolean
  struck: boolean
  cooldown: number
  retarget: number
  walked: number
  out: boolean
  drift: 1 | -1
  flight?: Flight
}

interface Plan {
  victim: number
  attacker: number
  at: number
  side: 1 | -1
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
const round = (value: number) => Math.round(value * 1000) / 1000
export const isFightMove = (action: FightAction): action is FightMove => action in MOVES

// `places` holds each fighter's final place (1 is the winner). Knockouts follow it from last place up.
export function createFight(places: readonly number[], seed: string): Fight {
  const random = dailyRandom(`fight:${seed}`)
  const count = places.length
  const order = places.map((place, index) => ({ place, index })).sort((a, b) => a.place - b.place || a.index - b.index)
  const winner = order[0].index
  const victims = order.slice(1).map(entry => entry.index).reverse()
  const corners = Array.from({ length: count }, (_, index) => index)
  for (let index = count - 1; index > 0; index--) {
    const swap = Math.floor(random() * (index + 1));
    [corners[index], corners[swap]] = [corners[swap], corners[index]]
  }
  const bodies: Body[] = places.map((_, index) => {
    const angle = Math.PI / 4 + 2 * Math.PI * corners[index] / count
    const x = 0.88 * Math.cos(angle)
    return {
      x, z: 0.75 * Math.sin(angle), vx: 0, vz: 0, facing: x < 0 ? 1 : -1, action: 'guard', since: 0,
      move: 'jab', target: -1, knockout: false, struck: false, cooldown: BELL_MS + 100 + random() * 400,
      retarget: 0, walked: 0, out: false, drift: random() < 0.5 ? 1 : -1,
    }
  })

  const duration = fightDuration(count)
  const dt = FIGHT_STEP_MS / 1000
  const frames: FighterFrame[][] = []
  const hits: FightHit[] = []
  const knockouts: FightKnockout[] = []
  const shakes: Fight['shakes'] = []
  const lastShake: Partial<Record<RingSide, number>> = {}
  let plan: Plan | undefined
  let winAt: number | undefined

  const distance = (a: number, b: number) => Math.hypot(bodies[a].x - bodies[b].x, bodies[a].z - bodies[b].z)
  const alive = (index: number) => !bodies[index].out && bodies[index].action !== 'fly'
  const valid = (index: number) => alive(index) && index !== plan?.victim && index !== plan?.attacker
  const nearest = (index: number, options: number[]) =>
    options.reduce((best, other) => distance(index, other) < distance(index, best) - 1e-9 ? other : best)
  const face = (body: Body, toward: Body) => {
    if (Math.abs(toward.x - body.x) > 0.06) body.facing = toward.x > body.x ? 1 : -1
  }
  const shake = (side: RingSide, time: number) => {
    if (time - (lastShake[side] ?? -1000) < 260) return
    lastShake[side] = time
    shakes.push({ at: time, side })
  }
  const startAttack = (index: number, move: FightMove, target: number, knockout: boolean, time: number) => {
    Object.assign(bodies[index], { action: move, move, target, knockout, struck: false, since: time })
  }
  const pickTarget = (index: number) => {
    const options = bodies.map((_, other) => other).filter(other => other !== index && valid(other))
    if (!options.length) return -1
    return random() < 0.4 ? options[Math.floor(random() * options.length)] : nearest(index, options)
  }

  function launch(victimIndex: number, attackerIndex: number, side: 1 | -1, time: number) {
    const victim = bodies[victimIndex]
    const attacker = bodies[attackerIndex]
    let landing: [number, number] = [side * 1.2, victim.z]
    let roomiest = -1
    for (let attempt = 0; attempt < 8 && roomiest < 0.5; attempt++) {
      const z = clamp(victim.z + (random() * 2 - 1) * 0.7, -1.28, 1)
      // The ring looks narrower towards the back, so landings there sit further out to clear the ropes.
      const candidate: [number, number] = [side * (1.12 + 0.25 * (1 - z) + random() * 0.06), z]
      const room = Math.min(Infinity, ...knockouts.map(knockout => Math.hypot(knockout.x - candidate[0], knockout.z - candidate[1])))
      if (room > roomiest) {
        roomiest = room
        landing = candidate
      }
    }
    victim.flight = {
      from: [victim.x, victim.z], to: landing, height: 0.5 + random() * 0.3,
      spin: (random() < 0.5 ? -1 : 1) * (random() < 0.5 ? 360 : 720), crossed: false,
    }
    Object.assign(victim, { action: 'fly', since: time, vx: 0, vz: 0, facing: side, struck: false })
    knockouts.push({ at: time, landed: time + FLIGHT_MS, fighter: victimIndex, x: landing[0], z: landing[1] })
    hits.push({
      at: time, x: (victim.x + attacker.x) / 2, z: (victim.z + attacker.z) / 2,
      attacker: attackerIndex, target: victimIndex, move: 'haymaker', knockout: true,
    })
    plan = undefined
  }

  function strike(index: number, time: number) {
    const body = bodies[index]
    const target = bodies[body.target]
    if (!target || target.out || target.action === 'fly') return
    if (body.knockout) {
      if (plan?.attacker === index) launch(body.target, index, plan.side, time)
      return
    }
    const dx = target.x - body.x
    const dz = target.z - body.z
    if (Math.abs(dz) > LANE + 0.06 || Math.abs(dx) > MOVES[body.move].reach + 0.16) return
    Object.assign(target, { action: 'hurt', since: time, struck: false, knockout: false })
    target.vx = Math.sign(dx || body.facing) * MOVES[body.move].push * 2.2
    target.vz = 0
    hits.push({
      at: time, x: (body.x + target.x) / 2, z: (body.z + target.z) / 2,
      attacker: index, target: body.target, move: body.move, knockout: false,
    })
  }

  function advance(body: Body, dx: number, dz: number, length: number, step: number) {
    body.x += dx / length * step
    body.z += dz / length * step
    body.walked += step
    body.action = 'walk'
  }

  function fly(body: Body, time: number) {
    if (!body.flight) return
    const progress = Math.min(1, (time - body.since) / FLIGHT_MS)
    const eased = 1 - (1 - progress) * (1 - progress)
    const { from, to } = body.flight
    body.x = from[0] + (to[0] - from[0]) * eased
    body.z = from[1] + (to[1] - from[1]) * eased
    if (!body.flight.crossed && Math.max(Math.abs(body.x), Math.abs(body.z)) >= 1) {
      body.flight.crossed = true
      shake(body.x < 0 ? 'left' : 'right', time)
    }
    if (progress >= 1) Object.assign(body, { action: 'out', out: true, x: to[0], z: to[1] })
  }

  function retreat(body: Body, side: 1 | -1) {
    const dx = side * 0.74 - body.x
    if (Math.abs(dx) < 0.03) return
    const step = Math.min(Math.abs(dx), 0.7 * dt)
    body.x += Math.sign(dx) * step
    body.walked += step
    body.action = 'walk'
  }

  function stalk(index: number, time: number, current: Plan) {
    const body = bodies[index]
    const victim = bodies[current.victim]
    const goalX = victim.x - current.side * SLOT
    const dx = goalX - body.x
    const dz = victim.z - body.z
    const length = Math.hypot(dx, dz)
    const startAt = current.at - MOVES.haymaker.hit
    body.facing = current.side
    if (length < 0.03) return
    const speed = clamp(length / (Math.max(100, startAt - 250 - time) / 1000) * 1.15, 0.9, 3.2)
    advance(body, dx, dz, length, Math.min(length, speed * dt))
  }

  function brawl(index: number, time: number) {
    const body = bodies[index]
    if (body.target < 0 || !valid(body.target) || body.retarget <= 0) {
      body.target = pickTarget(index)
      body.retarget = 1600 + random() * 1600
    }
    const target = bodies[body.target]
    if (!target) {
      if (!body.cooldown && winAt === undefined) startAttack(index, 'jab', -1, false, time)
      return
    }
    face(body, target)
    const dx = target.x - body.x
    const dz = target.z - body.z
    if (Math.abs(dz) <= LANE && Math.abs(dx) <= 0.56) {
      if (body.cooldown) {
        body.z += body.drift * 0.1 * dt
      } else {
        const roll = random()
        startAttack(index, roll < 0.5 ? 'jab' : roll < 0.78 ? 'slam' : 'haymaker', body.target, false, time)
      }
      return
    }
    const goalX = target.x + (dx >= 0 ? -SLOT : SLOT)
    const gx = goalX - body.x
    const gz = dz
    const length = Math.hypot(gx, gz)
    if (length > 0.02) advance(body, gx, gz, length, Math.min(length, WALK_SPEED * dt))
  }

  function think(index: number, time: number) {
    const body = bodies[index]
    if (body.out) return
    if (body.action === 'fly') { fly(body, time); return }
    const current = plan?.attacker === index ? plan : undefined
    if (current && time >= current.at - MOVES.haymaker.hit && !(body.knockout && isFightMove(body.action))) {
      body.facing = current.side
      startAttack(index, 'haymaker', current.victim, true, time)
      return
    }
    const elapsed = time - body.since
    if (isFightMove(body.action)) {
      if (current && body.knockout && elapsed < MOVES.haymaker.hit - 100) {
        const victim = bodies[current.victim]
        const dx = victim.x - current.side * SLOT - body.x
        const dz = victim.z - body.z
        const length = Math.hypot(dx, dz)
        if (length > 0.02) {
          body.x += dx / length * Math.min(length, 3.2 * dt)
          body.z += dz / length * Math.min(length, 3.2 * dt)
        }
      }
      if (!body.struck && elapsed >= MOVES[body.action].hit) {
        body.struck = true
        strike(index, time)
      }
      if (elapsed >= MOVES[body.action].ms) {
        Object.assign(body, { action: 'guard', since: time, target: -1, knockout: false, cooldown: 250 + random() * 450 })
      }
      return
    }
    if (body.action === 'hurt') {
      if (elapsed >= HURT_MS) {
        Object.assign(body, { action: 'guard', since: time, cooldown: Math.max(body.cooldown, 250 + random() * 300) })
      }
      return
    }
    if (body.action === 'win' || time < BELL_MS) return
    body.action = 'guard'
    if (plan?.victim === index) {
      face(body, bodies[plan.attacker])
      if (time < plan.at - MOVES.haymaker.hit) retreat(body, plan.side)
    } else if (current) {
      stalk(index, time, current)
    } else {
      brawl(index, time)
    }
  }

  for (let step = 0; step * FIGHT_STEP_MS <= duration; step++) {
    const time = step * FIGHT_STEP_MS
    const knockoutAt = FIRST_KO_MS + KO_GAP_MS * knockouts.length
    if (!plan && knockouts.length < victims.length && time >= knockoutAt - PREP_MS) {
      const victim = victims[knockouts.length]
      const attacker = nearest(victim, bodies.map((_, other) => other).filter(other => other !== victim && alive(other)))
      const apart = bodies[victim].x - bodies[attacker].x
      plan = {
        victim, attacker, at: knockoutAt,
        side: Math.abs(apart) > 0.12 ? (apart > 0 ? 1 : -1) : bodies[victim].x >= 0 ? 1 : -1,
      }
    }
    if (winAt === undefined && knockouts.length === victims.length) winAt = (knockouts.at(-1)?.at ?? 0) + 1000
    if (winAt !== undefined && time >= winAt && bodies[winner].action !== 'win') {
      Object.assign(bodies[winner], { action: 'win', since: time, vx: 0, vz: 0 })
    }

    bodies.forEach((body, index) => {
      body.cooldown = Math.max(0, body.cooldown - FIGHT_STEP_MS)
      body.retarget = Math.max(0, body.retarget - FIGHT_STEP_MS)
      think(index, time)
    })

    bodies.forEach((body, index) => {
      if (body.out || body.action === 'fly') return
      body.x += body.vx * dt
      body.z += body.vz * dt
      const decay = Math.exp(-5.5 * dt)
      body.vx *= decay
      body.vz *= decay
      if (Math.abs(body.x) > LIMIT) {
        if (Math.abs(body.vx) > 0.5) shake(body.x < 0 ? 'left' : 'right', time)
        body.x = Math.sign(body.x) * LIMIT
        body.vx *= -0.3
      }
      if (Math.abs(body.z) > LIMIT) {
        if (Math.abs(body.vz) > 0.5) shake(body.z < 0 ? 'back' : 'front', time)
        body.z = Math.sign(body.z) * LIMIT
        body.vz *= -0.3
      }
      for (let other = index + 1; other < bodies.length; other++) {
        const rival = bodies[other]
        if (rival.out || rival.action === 'fly') continue
        const dx = body.x - rival.x
        const dz = body.z - rival.z
        const length = Math.hypot(dx, dz)
        if (length >= MIN_GAP) continue
        const push = (MIN_GAP - length) / 2
        const [ux, uz] = length > 0.001 ? [dx / length, dz / length] : [1, 0]
        body.x = clamp(body.x + ux * push, -LIMIT, LIMIT)
        body.z = clamp(body.z + uz * push, -LIMIT, LIMIT)
        rival.x = clamp(rival.x - ux * push, -LIMIT, LIMIT)
        rival.z = clamp(rival.z - uz * push, -LIMIT, LIMIT)
      }
    })

    frames.push(bodies.map(body => {
      let lift = 0
      let spin = 0
      let progress = 0
      if (body.action === 'fly' && body.flight) {
        progress = Math.min(1, (time - body.since) / FLIGHT_MS)
        lift = body.flight.height * 4 * progress * (1 - progress)
        spin = body.flight.spin * progress
      } else if (isFightMove(body.action)) {
        progress = clamp((time - body.since) / MOVES[body.action].ms, 0, 1)
      } else if (body.action === 'hurt') {
        progress = clamp((time - body.since) / HURT_MS, 0, 1)
      } else if (body.action === 'win') {
        lift = 0.14 * Math.abs(Math.sin((time - body.since) / 170))
      }
      return {
        x: round(body.x), z: round(body.z), lift: round(lift), spin: Math.round(spin), facing: body.facing,
        action: body.action, progress: round(progress), walked: round(body.walked), out: body.out,
      }
    }))
  }

  return { frames, hits, knockouts, shakes, winner, duration }
}
