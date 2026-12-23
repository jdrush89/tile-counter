// Ragdoll physics for an animal picked up with the grabber, in the garden's unscaled pixels (y points down).
export type GardenPoint = { x: number; y: number }

export type GardenCarry = {
  id: string
  pointer?: number
  center: GardenPoint
  previous: GardenPoint
  velocity: GardenPoint
  // Distance from the grab point to the body's center, and the body angle that hangs straight down.
  length: number
  rest: number
  width: number
  height: number
  // Clockwise, in radians, as CSS rotates.
  angle: number
  spin: number
  state: 'held' | 'falling' | 'settling' | 'landed'
}

const GRAVITY = 2600
const HELD_DAMPING = 0.18
const MAX_THROW = 2600
const MAX_SPIN = 14
const BOUNCE = 0.35
const MIN_BOUNCE_SPEED = 260

const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value))
const hang = (from: GardenPoint, to: GardenPoint) => Math.atan2(to.x - from.x, to.y - from.y)

function nearest(angle: number, to: number) {
  return angle + Math.round((to - angle) / (2 * Math.PI)) * 2 * Math.PI
}

export function grabGardenPet(id: string, pointer: number, at: GardenPoint, box: {
  center: GardenPoint; width: number; height: number; angle?: number
}): GardenCarry {
  const angle = box.angle ?? 0
  const length = Math.max(4, Math.hypot(box.center.x - at.x, box.center.y - at.y))
  const center = length > 4 ? box.center : { x: at.x, y: at.y + length }
  return {
    id, pointer, center, previous: center, velocity: { x: 0, y: 0 }, length, rest: angle + hang(at, center),
    width: box.width, height: box.height, angle, spin: 0, state: 'held',
  }
}

export function holdGardenPet(carry: GardenCarry, at: GardenPoint, dt: number, reduced: boolean): GardenCarry {
  if (reduced) {
    const center = { x: at.x + carry.length * Math.sin(carry.rest), y: at.y + carry.length * Math.cos(carry.rest) }
    return { ...carry, center, previous: center, angle: 0, spin: 0, velocity: { x: 0, y: 0 } }
  }
  if (dt <= 0) return carry
  const keep = Math.pow(HELD_DAMPING, dt)
  const free = {
    x: carry.center.x + (carry.center.x - carry.previous.x) * keep,
    y: carry.center.y + (carry.center.y - carry.previous.y) * keep + GRAVITY * dt * dt,
  }
  const reach = Math.hypot(free.x - at.x, free.y - at.y) || 1
  const center = { x: at.x + (free.x - at.x) * carry.length / reach, y: at.y + (free.y - at.y) * carry.length / reach }
  const angle = nearest(carry.rest - hang(at, center), carry.angle)
  return {
    ...carry, center, previous: carry.center, angle, spin: (angle - carry.angle) / dt,
    velocity: { x: (center.x - carry.center.x) / dt, y: (center.y - carry.center.y) / dt },
  }
}

export function dropGardenPet(carry: GardenCarry, reduced: boolean): GardenCarry {
  return {
    ...carry, pointer: undefined, state: reduced ? 'settling' : 'falling',
    velocity: reduced ? { x: 0, y: 0 } : { x: clamp(carry.velocity.x, MAX_THROW), y: clamp(carry.velocity.y, MAX_THROW) },
    spin: reduced ? 0 : clamp(carry.spin, MAX_SPIN), angle: reduced ? 0 : carry.angle,
  }
}

// Half the height of the body's rotated bounding box.
function reach(carry: GardenCarry, angle: number) {
  return (Math.abs(carry.width * Math.sin(angle)) + Math.abs(carry.height * Math.cos(angle))) / 2
}

// Steps a dropped animal until it lands standing on the floor.
export function fallGardenPet(
  carry: GardenCarry, dt: number, floorAt: (x: number) => number, walls: { left: number; right: number },
): GardenCarry {
  let { center, velocity, angle, spin, state } = carry
  if (state === 'held' || state === 'landed') return carry
  if (state === 'falling') {
    velocity = { x: velocity.x, y: velocity.y + GRAVITY * dt }
    center = { x: center.x + velocity.x * dt, y: center.y + velocity.y * dt }
    angle += spin * dt
    spin *= Math.exp(-0.8 * dt)
  } else {
    // Roll back onto its feet the short way round.
    angle = nearest(angle, 0)
    angle = Math.abs(angle) < 0.02 ? 0 : angle * Math.exp(-11 * dt)
    velocity = { x: velocity.x * Math.exp(-9 * dt), y: 0 }
    center = { x: center.x + velocity.x * dt, y: center.y }
  }
  if (center.x < walls.left || center.x > walls.right) {
    center = { ...center, x: Math.max(walls.left, Math.min(walls.right, center.x)) }
    velocity = { ...velocity, x: -velocity.x * 0.5 }
  }
  const floor = floorAt(center.x) - reach(carry, angle)
  if (state === 'settling' || center.y >= floor) {
    center = { ...center, y: floor }
    if (state === 'falling' && velocity.y > MIN_BOUNCE_SPEED) {
      velocity = { x: velocity.x * 0.7, y: -velocity.y * BOUNCE }
      spin *= 0.6
    } else if (state === 'falling') {
      state = 'settling'
    } else if (angle === 0 && Math.abs(velocity.x) < 20) state = 'landed'
  }
  return { ...carry, center, previous: center, velocity, angle, spin, state }
}
