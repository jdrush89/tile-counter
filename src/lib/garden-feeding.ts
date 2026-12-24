import type { GardenActivity } from './garden-activity.ts'

export const GARDEN_FOOD_LIFETIME = 8_000
const FOOD_RUN_SPEED = 0.48
const EAT_DURATION = 0.85

export type GardenFood = {
  id: number
  x: number
  height: number
  droppedAt: number
  fallMs: number
}

export function stepGardenFeeding(
  pets: readonly GardenActivity[], bags: readonly GardenFood[], now: number, dt: number,
  paused: ReadonlySet<string>, reduced: boolean, halfWidths: ReadonlyMap<string, number>,
  wantsFood: (id: string) => boolean, pace = 1,
) {
  const food = new Map(bags.filter(bag => now - bag.droppedAt < GARDEN_FOOD_LIFETIME).map(bag => [bag.id, bag]))
  const busy = new Set(paused)
  const landed = Array.from(food.values()).filter(bag => now >= bag.droppedAt + bag.fallMs)
  const arrivals = new Map<number, { id: string; distance: number }>()
  const next = pets.map(pet => {
    if (paused.has(pet.id) || pet.action === 'sleep') return pet
    if (pet.action === 'eat' && pet.elapsed + dt < pet.duration) {
      busy.add(pet.id)
      return { ...pet, elapsed: pet.elapsed + dt }
    }
    if (pet.action === 'eat') return { ...pet, action: 'look' as const, elapsed: 0, duration: 1.4 }
    const half = landed.length && wantsFood(pet.id) ? halfWidths.get(pet.id) : undefined
    if (half === undefined) {
      return pet.foodId === undefined ? pet
        : { ...pet, action: 'look' as const, elapsed: 0, duration: 1.4, foodId: undefined }
    }
    const span = 1 - 2 * half
    const center = half + pet.x * span
    let target: { bag: GardenFood; goal: number; distance: number; facing: -1 | 1 } | undefined
    for (const bag of landed) {
      const gap = bag.x - center
      const facing = gap >= 0 ? 1 : -1
      const reach = half * 0.55
      const goal = Math.abs(gap) <= reach ? pet.x : Math.max(0, Math.min(1, pet.x + (gap - reach * facing) / span))
      const distance = Math.abs(goal - pet.x) * span
      if (!target || distance < target.distance) {
        target = { bag, goal, distance, facing }
      }
    }
    if (!target) return pet
    const { bag, goal, distance, facing } = target
    busy.add(pet.id)
    const foodId = bag.id
    const step = reduced ? distance : Math.min(distance, FOOD_RUN_SPEED * pace * dt)
    if (step === distance) {
      const first = arrivals.get(foodId)
      if (!first || distance < first.distance) arrivals.set(foodId, { id: pet.id, distance })
    }
    const x = step === distance ? goal : pet.x + Math.sign(goal - pet.x) * step / span
    return { ...pet, x, facing, action: 'run' as const, stride: pet.stride + step / span * 64 / pace, elapsed: 0, duration: 0.8, partner: undefined, foodId, seeking: undefined }
  })

  for (const id of arrivals.keys()) food.delete(id)
  return {
    food: Array.from(food.values()),
    busy,
    eaters: Array.from(arrivals.values(), arrival => arrival.id),
    pets: next.map(pet => {
      const arrival = pet.foodId === undefined ? undefined : arrivals.get(pet.foodId)
      return arrival?.id === pet.id
        ? { ...pet, action: 'eat' as const, elapsed: 0, duration: EAT_DURATION, foodId: undefined }
        : pet
    }),
  }
}
