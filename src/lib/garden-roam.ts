import type { RacerFrame } from './garden-race.ts'

// Swimming and climbing have no lanes: the animals share one stretch of cave or mountain and steer through it together.
// Where each one goes sideways is planned over the whole course at once. The plan weaves round every hazard the animal is meant to
// miss, lines up on the ones it is meant to hit, keeps out of the way of the animals planned before it and otherwise stays close
// to the line it drifts along. How far along the course the animal is never depends on any of this, so the finishing order stays
// exactly what the results call for.

// How far either side of the middle an animal's centre can go, in metres.
export const CHANNEL = 8
// Half the length and half the width an animal fills when it touches something.
export const BODY_X = 1
export const BODY_Y = 0.8
// The room an animal leaves when it goes round a hazard.
export const CLEAR = 0.5

// The room an animal likes to have to itself, and how much of it two animals can share before they look to be on top of each other.
const SPACE_X = 3
const SPACE_Y = 2.4
const FIT_X = 2.6
const FIT_Y = 1.8
// The plan is worked out on a grid: a column every DX metres along the course and a row every DY metres across it.
// Between columns an animal can move up to MOVES rows, which keeps every swerve gentle enough to look natural.
const DX = 1
const DY = 0.2
const MOVES = 2
const KINDS = 2 * MOVES + 1
const LIMIT = CHANNEL - 0.4
// Animals shy away from the walls, from this far out.
const WALL = 1.6
const W_WALL = 6
// What it costs to change how steeply the path is going, to share a patch of water or rock with another animal,
// and to miss the middle of a hazard the animal is meant to hit.
const W_TURN = 3
const W_SEP = 120
const W_MISS = 400
// How far a collision throws an animal sideways, and how far along the course it takes to settle back onto its line.
const KNOCK = 1.1
const MEND = 3
// How close to the middle of a hazard a hit has to be, as a share of the hazard's size.
const WINDOW = 0.25
// How many times each animal looks again at its path once all the others have one.
const ROUNDS = 1

const TURN = Float32Array.from({ length: KINDS * KINDS }, (_, index) => W_TURN * ((index % KINDS) - Math.floor(index / KINDS)) ** 2)

export interface Wave {
  sway: number
  period: number
  phase: number
}

// Where an animal lines up at the start, and the slow weaving it does on the way.
export interface Home {
  slot: number
  own: Wave
  pack: Wave
}

export interface Hazard {
  id: number
  at: number
  y: number
  // Half the length and half the width of the patch of cave or mountain it takes up, and how far short of its middle a collision begins.
  reach: number
  wide: number
  trigger: number
}

export interface Mover {
  home: Home
  // The hazards this animal is set to run into.
  hits: ReadonlySet<number>
  // Where the animal is along the course at every step, and whether it is in the middle of a collision.
  frames: readonly Pick<RacerFrame, 'x' | 'action' | 'obstacle' | 'progress'>[]
}

export interface Roamed {
  y: number[][]
  vy: number[][]
  // Hazards touched that should have been cleared, hits that missed, and animals with no way through.
  faults: number
  // How much the animals overlapped, summed over the whole race.
  crowding: number
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
const smooth = (value: number) => value * value * (3 - 2 * value)
const wave = ({ sway, period, phase }: Wave, along: number) => sway * Math.sin(2 * Math.PI * along / period + phase)

export const startY = (slot: number) => (slot - 1.5) * 2.8

// The line an animal follows when nothing is in its way. `along` is how far it is from the start.
export function homeY({ slot, own, pack }: Home, along: number) {
  const settle = smooth(clamp(along / 14, 0, 1))
  return clamp(startY(slot) + settle * (wave(pack, along) + wave(own, along)), 1 - CHANNEL, CHANNEL - 1)
}

const closeness = (dx: number, dy: number, hazard: Hazard) => Math.hypot(dx / (hazard.reach + BODY_X), dy / (hazard.wide + BODY_Y))

// Where an animal aims within a hazard it is set to hit: a little off the middle, a different amount for each.
const aimAt = (hazard: Hazard, racer: number) => hazard.y + (((racer * 5 + hazard.id * 3) % 5) - 2 || 1) * 0.1 * hazard.wide

export function roam(hazards: readonly Hazard[], movers: readonly Mover[], start: number, goStep: number, stepMs: number): Roamed {
  const dt = stepMs / 1000
  const steps = movers[0].frames.length
  const y = movers.map(mover => new Array<number>(steps).fill(startY(mover.home.slot)))
  const vy = movers.map(() => new Array<number>(steps).fill(0))
  const half = Math.round(LIMIT / DY)
  const rows = 2 * half + 1
  const rowY = (row: number) => (row - half) * DY
  let faults = 0

  // The path an animal takes across the course, one height for every column of the grid, or nothing if there is no way through.
  function chart(index: number, planned: readonly number[]) {
    const { home, hits, frames } = movers[index]
    const cols = Math.floor((frames[steps - 1].x - start) / DX) + 1

    // The step at which the animal reaches each column.
    const reach = new Int32Array(cols)
    for (let col = 0, step = goStep; col < cols; col++) {
      while (step < steps - 1 && frames[step].x < start + col * DX) step++
      reach[col] = step
    }

    // Cells it cannot be in: those taken up by a hazard it means to miss.
    const shut = new Uint8Array(cols * rows)
    hazards.forEach(hazard => {
      if (hits.has(hazard.id)) return
      const zone = hazard.reach + BODY_X + CLEAR
      const block = hazard.wide + BODY_Y + CLEAR
      for (let col = Math.max(0, Math.floor((hazard.at - zone - start) / DX)); col < cols; col++) {
        const u = (start + col * DX - hazard.at) / zone
        if (u >= 1) break
        if (u <= -1) continue
        const reachY = block * Math.sqrt(1 - u * u)
        const low = Math.max(0, Math.floor((hazard.y - reachY) / DY + half) + 1)
        const high = Math.min(rows - 1, Math.ceil((hazard.y + reachY) / DY + half) - 1)
        for (let row = low; row <= high; row++) shut[col * rows + row] = 1
      }
    })

    // What each cell costs: how far it is from the line the animal likes, how close it is to a wall, how far it is from the middle of a hazard
    // at the moment the animal is meant to hit it, and how much room it takes from the animals already planned.
    const price = new Float32Array(cols * rows)
    for (let col = 0; col < cols; col++) {
      const x = start + col * DX
      const line = homeY(home, x - start)
      for (let row = 0; row < rows; row++) {
        const over = Math.max(0, Math.abs(rowY(row)) - (CHANNEL - WALL))
        price[col * rows + row] = DX * ((rowY(row) - line) ** 2 + W_WALL * over * over)
      }
      for (const other of planned) {
        const step = reach[col]
        const gx = (x - movers[other].frames[step].x) / SPACE_X
        if (Math.abs(gx) >= 1) continue
        const there = y[other][step]
        const span = SPACE_Y * Math.sqrt(1 - gx * gx)
        for (let row = Math.max(0, Math.ceil((there - span) / DY + half)); row <= Math.min(rows - 1, Math.floor((there + span) / DY + half)); row++) {
          const d = Math.hypot(gx, (rowY(row) - there) / SPACE_Y)
          if (d < 1) price[col * rows + row] += DX * W_SEP * (1 - d) ** 2
        }
      }
    }

    for (const id of hits) {
      const hazard = hazards[id]
      const step = frames.findIndex(frame => frame.action === 'hit' && frame.obstacle === id)
      if (step < 0) continue
      const aim = aimAt(hazard, index)
      const slack = WINDOW * (hazard.wide + BODY_Y)
      const near = Math.floor((frames[step].x - start) / DX)
      for (const col of [near, near + 1]) {
        if (col < 0 || col >= cols) continue
        for (let row = 0; row < rows; row++) {
          const out = Math.max(0, Math.abs(rowY(row) - aim) - slack)
          price[col * rows + row] += W_MISS * out * out
        }
      }
    }

    // The cheapest way across: for every cell, how it was reached and the total cost so far, kept separately for each way of arriving.
    const total = new Float32Array(cols * rows * KINDS).fill(Infinity)
    const came = new Int8Array(cols * rows * KINDS)
    total[clamp(Math.round(startY(home.slot) / DY) + half, 0, rows - 1) * KINDS + MOVES] = 0
    for (let col = 0; col < cols - 1; col++) {
      for (let row = 0; row < rows; row++) {
        for (let kind = 0; kind < KINDS; kind++) {
          const so = total[(col * rows + row) * KINDS + kind]
          if (so === Infinity) continue
          for (let next = 0; next < KINDS; next++) {
            const target = row + next - MOVES
            if (target < 0 || target >= rows || shut[(col + 1) * rows + target]) continue
            const cost = so + TURN[kind * KINDS + next] + price[(col + 1) * rows + target]
            const slot = ((col + 1) * rows + target) * KINDS + next
            if (cost < total[slot]) [total[slot], came[slot]] = [cost, kind]
          }
        }
      }
    }

    let best = Infinity
    let row = -1
    let kind = 0
    for (let candidate = 0; candidate < rows; candidate++) {
      for (let way = 0; way < KINDS; way++) {
        const cost = total[((cols - 1) * rows + candidate) * KINDS + way]
        if (cost < best) [best, row, kind] = [cost, candidate, way]
      }
    }
    if (row < 0) return undefined

    const path = new Float64Array(cols)
    for (let col = cols - 1; col >= 0; col--) {
      path[col] = rowY(row)
      if (!col) break
      const before = came[(col * rows + row) * KINDS + kind]
      row -= kind - MOVES
      kind = before
    }
    path[0] = startY(home.slot)
    return path
  }

  // Gives an animal a path that keeps clear of the animals named. One that has no way through carries on along its own line, which counts as a fault.
  const through = new Set<number>()
  function steer(index: number, others: readonly number[]) {
    const { home, hits, frames } = movers[index]
    const cols = Math.floor((frames[steps - 1].x - start) / DX) + 1
    let path = chart(index, others)
    if (path) through.add(index)
    else if (through.has(index)) return
    else path = Float64Array.from({ length: cols }, (_, col) => homeY(home, col * DX))
    // The cheapest path is made of straight runs; a little averaging makes it flow.
    const line = Float64Array.from(path, (_, col) => {
      if (!col) return path[0]
      let sum = 0
      let weight = 0
      for (let near = Math.max(0, col - 2); near <= Math.min(cols - 1, col + 2); near++) {
        const w = 3 - Math.abs(near - col)
        sum += path[near] * w
        weight += w
      }
      return sum / weight
    })

    // Between the columns the path is a smooth curve, so the animal never changes how steeply it swims in a jolt.
    const ys = y[index]
    for (let step = goStep; step < steps; step++) {
      const u = clamp((frames[step].x - start) / DX, 0, cols - 1)
      const col = Math.min(cols - 2, Math.floor(u))
      const t = u - col
      const [a, b, c, d] = [line[Math.max(0, col - 1)], line[col], line[col + 1], line[Math.min(cols - 1, col + 2)]]
      ys[step] = 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
    }

    // A collision throws the animal off its line, and it drifts back over the next few metres.
    for (const id of hits) {
      const first = frames.findIndex(frame => frame.action === 'hit' && frame.obstacle === id)
      if (first < 0) continue
      let last = first
      while (last + 1 < steps && frames[last + 1].action === 'hit' && frames[last + 1].obstacle === id) last++
      let dir = ys[first] >= hazards[id].y ? 1 : -1
      if (Math.abs(ys[first] + dir * KNOCK) > LIMIT) dir = -dir
      for (let step = first; step < steps; step++) {
        const push = step <= last ? 1 - (1 - clamp(frames[step].progress, 0, 1)) ** 2 : 1 - smooth(clamp((frames[step].x - frames[last].x) / MEND, 0, 1))
        if (push <= 0) break
        ys[step] += dir * KNOCK * push
      }
    }
    for (let step = goStep; step < steps; step++) {
      ys[step] = clamp(ys[step], -CHANNEL, CHANNEL)
      vy[index][step] = (ys[step] - ys[step - 1]) / dt
    }
  }

  // Animals set to hit something go first, since they have to be in one particular place; the rest make room for them.
  // Then each one plans again with every other animal in view, so none keeps a path that crosses one that was planned after it.
  const order = movers.map((_, index) => index).sort((a, b) => movers[b].hits.size - movers[a].hits.size || a - b)
  order.forEach((index, turn) => steer(index, order.slice(0, turn)))
  for (let round = 0; round < ROUNDS; round++) order.forEach(index => steer(index, order.filter(other => other !== index)))
  faults += movers.length - through.size

  const resting = (index: number, step: number) => movers[index].frames[step].action === 'finish' || movers[index].frames[step].action === 'win'
  let crowding = 0
  for (let step = goStep; step < steps; step++) {
    for (let a = 0; a < movers.length; a++) {
      for (let b = a + 1; b < movers.length; b++) {
        if (resting(a, step) && resting(b, step)) continue
        const d = Math.hypot((movers[a].frames[step].x - movers[b].frames[step].x) / FIT_X, (y[a][step] - y[b][step]) / FIT_Y)
        if (d < 1) crowding += (1 - d) ** 2
      }
    }
  }

  movers.forEach((mover, index) => {
    hazards.forEach((hazard, id) => {
      if (mover.hits.has(id)) {
        const step = mover.frames.findIndex(frame => frame.action === 'hit' && frame.obstacle === id)
        if (step < 0 || closeness(mover.frames[step].x - hazard.at, y[index][step] - hazard.y, hazard) > 0.95) faults++
        return
      }
      if (mover.frames.some((frame, step) => closeness(frame.x - hazard.at, y[index][step] - hazard.y, hazard) < 0.97)) faults++
    })
  })

  return { y, vy, faults, crowding }
}
