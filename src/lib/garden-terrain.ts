// The garden's ground profile, in the garden's unscaled pixels measured from the scene.
export type GardenTerrain = {
  // Where the walking track starts, how wide it is, and the ground line from the top.
  edge: number
  width: number
  ground: number
  fountain?: { center: number; width: number }
  // Seat tops, measured as height above the ground.
  seats: readonly { left: number; right: number; height: number }[]
  // Ponds and lakes animals can swim in, and how far their shallow banks reach in from each side.
  waters: readonly { left: number; right: number; bank: number }[]
}

export type GardenSeat = { position: number; reach: number }

// How much of a fully swimming animal is below the water.
export const SWIM_DEPTH = 0.45

const clamp = (value: number) => Math.max(0, Math.min(1, value))

export function walkerCenter(terrain: GardenTerrain, position: number, walker: number) {
  return terrain.edge + walker / 2 + Math.max(0, terrain.width - walker) * position
}

export function walkerPosition(terrain: GardenTerrain, x: number, walker: number) {
  return clamp((x - terrain.edge - walker / 2) / Math.max(1, terrain.width - walker))
}

export function riseAt(terrain: GardenTerrain, x: number) {
  let rise = 0
  const { fountain } = terrain
  if (fountain) {
    // Matches the fountain drawing: the bowl on top and the wide base around it.
    const offset = Math.abs(x - fountain.center) / (fountain.width / 2)
    rise = offset <= 0.235 ? fountain.width * (48 / 180) : offset <= 0.456 ? fountain.width * (18 / 180) : 0
  }
  for (const seat of terrain.seats) {
    if (x >= seat.left && x <= seat.right) rise = Math.max(rise, seat.height)
  }
  return rise
}

// 0 on dry land, easing to 1 past the shallow banks of a pond or lake.
export function swimAt(terrain: GardenTerrain, x: number) {
  const water = terrain.waters.find(({ left, right }) => x > left && x < right)
  if (!water) return 0
  return Math.min(1, (x - water.left) / water.bank, (water.right - x) / water.bank)
}

// Where an animal of this width sits squarely on each seat.
export function seatsFor(terrain: GardenTerrain, walker: number): GardenSeat[] {
  const span = Math.max(1, terrain.width - walker)
  return terrain.seats.map(seat => {
    const half = (seat.right - seat.left) / 2
    return {
      position: walkerPosition(terrain, seat.left + half, walker),
      reach: Math.max(half * 0.35, half - walker * 0.3) / span,
    }
  })
}
