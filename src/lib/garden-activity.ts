type Activity = 'walk' | 'look' | 'sit' | 'run' | 'jump' | 'fly' | 'talk' | 'eat' | 'sleep'

export type GardenActivity = {
  id: string
  x: number
  facing: -1 | 1
  action: Activity
  elapsed: number
  duration: number
  stride: number
  chatCooldown: number
  partner?: string
  replies?: boolean
  foodId?: number
  // A seat this animal is walking over to.
  seeking?: number
  // Fliers take off instead of running or hopping, cruising at a share of the sky's height.
  flies?: boolean
  altitude?: number
}

const WALK_SPEED = 0.07
const RUN_SPEED = 0.16
const FLY_SPEED = 0.09
// The share of a flight spent climbing, and again descending.
const TAKEOFF = 0.22
const CHAT_DISTANCE = 0.27
const CHAT_DURATION = 2.2
export const COURTING_GAP = 0.025
const DURATIONS = {
  walk: [2, 4], look: [1.4, 2.6], sit: [2.4, 4.2], run: [0.85, 1.5], jump: [0.65, 0.85], fly: [4, 7],
} as const
const ACTIONS = ['walk', 'walk', 'walk', 'look', 'look', 'sit', 'sit', 'run', 'jump'] as const
const SEEK_CHANCE = 0.14
const SEAT_SIT_CHANCE = 0.55
const SEAT_SIT = [4.5, 8] as const

type Seat = { position: number; reach: number }
// Sprite IDs of animals that fly around the Garden.
// Bird, Dragon, Griffin, Owl, Bat, Butterfly, Bee, Phoenix
const FLIERS = new Set([3, 8, 9, 35, 36, 37, 38, 51])

export function canGardenFly(animalId: number) {
  return FLIERS.has(animalId)
}

// Indexed by the shared animal sprite ID, not picker order.
const NOISES = [
  'Woof!', 'Meow!', 'Sniff sniff!', 'Chirp!', 'Hiss!', 'Boom!',
  'Hoo hoo!', 'Rrrrow!', 'Roar!', 'Screech!', 'Gloob!', 'Bloop!',
  'Chitter!', 'Rumble!', 'Hss-rawr!', 'Grrr...', 'RAWR!', 'Grunt!',
  'Blub!', 'Chomp!', 'Woooo!', 'Squeak!', 'Schlurp!', 'Achoo!',
  'Fizz!', 'Honk!', 'Glub!', 'Clack!', 'Neigh!', 'Snuffle!', 'Munch munch!', 'Plip!',
  'Yip yip!', 'Ribbit!', 'Squawk!', 'Hoot!', 'Eek eek!', 'Flutter!', 'Bzzz!', 'Hmph.',
  'Splorch!', 'Snip snip!', 'Toot!', 'Hmmm!', 'Grrroar!', 'Growl!', 'Oink!', 'Moo!',
  'Yaaawn...', 'Huff huff!', 'Chirr!', 'Kree-ah!', 'Blep!', 'Squish!',
]

export function getGardenNoise(animalId: number) {
  return NOISES[animalId]
}

export function startGardenActivity(id: string, index: number, entering: boolean): GardenActivity {
  const x = entering ? 0 : 0.12 + ((0.31 + index * 0.382) % 1) * 0.76
  return { id, x, facing: x < 0.5 ? 1 : -1, action: 'walk', elapsed: 0, duration: 1.4 + (index % 4) * 0.43, stride: 0, chatCooldown: 0 }
}

export function getGardenJump(pet: GardenActivity) {
  return pet.action === 'jump' ? Math.sin(Math.PI * pet.elapsed / pet.duration) : 0
}

// How high a flier is, from 0 on the ground to 1 at the top of the sky.
export function getGardenFlight(pet: GardenActivity) {
  if (pet.action !== 'fly') return 0
  const ease = (t: number) => { const k = Math.max(0, Math.min(1, t / TAKEOFF)); return k * k * (3 - 2 * k) }
  const t = pet.elapsed / pet.duration
  return (pet.altitude ?? 1) * ease(t) * ease(1 - t)
}

export function isGardenSpeaking(pet: GardenActivity) {
  return pet.action === 'talk' && (pet.replies ? pet.elapsed >= 1.15 && pet.elapsed < 2.05 : pet.elapsed >= 0.15 && pet.elapsed < 1.05)
}

function isSocial(pet: GardenActivity) {
  return pet.chatCooldown === 0 && (pet.action === 'walk' || pet.action === 'look' || pet.action === 'sit')
}

function startChat(pet: GardenActivity, other: GardenActivity, replies: boolean): GardenActivity {
  return {
    ...pet, seeking: undefined, action: 'talk', elapsed: 0, duration: CHAT_DURATION, chatCooldown: 8,
    facing: pet.x < other.x ? 1 : -1, partner: other.id, replies,
  }
}

export function stepGardenActivity(
  pets: readonly GardenActivity[], dt: number, paused: ReadonlySet<string>,
  reduced: boolean, random = Math.random, seats?: ReadonlyMap<string, readonly Seat[]>,
  // Scales speeds and distances, which are shares of the walking track, so they stay steady on screen in a wider Garden.
  pace = 1,
): GardenActivity[] {
  const awake = new Set(pets.filter(pet => pet.action !== 'sleep').map(pet => pet.id))
  const next = pets.map(pet => {
    if (pet.partner && (paused.has(pet.id) || paused.has(pet.partner) || !awake.has(pet.partner))) {
      return { ...pet, action: 'look' as const, partner: undefined, elapsed: 0, duration: 1.4 }
    }
    if (paused.has(pet.id) || pet.action === 'sleep') return pet
    const elapsed = Math.min(pet.duration, pet.elapsed + dt)
    const speed = reduced ? 0 : pet.action === 'walk' ? WALK_SPEED : pet.action === 'run' ? RUN_SPEED
      : pet.action === 'fly' ? FLY_SPEED : pet.action === 'jump' ? WALK_SPEED * 0.7 : 0
    let x = Math.max(0, Math.min(1, pet.x + speed * pace * (elapsed - pet.elapsed) * pet.facing))
    const flying = pet.action === 'fly'
    // Fliers turn back at the edge of the Garden instead of landing there.
    const turning = !reduced && (pet.action === 'look' && pet.elapsed < pet.duration / 2 && elapsed >= pet.duration / 2
      || flying && (pet.facing === 1 ? x === 1 : x === 0))
    const walkingOrRunning = pet.action === 'walk' || pet.action === 'run'
    const arrived = pet.action === 'walk' && pet.seeking !== undefined && (x - pet.seeking) * pet.facing >= 0
    if (arrived) x = pet.seeking!
    const reachedEdge = speed > 0 && walkingOrRunning && (pet.facing === 1 ? x === 1 : x === 0)
    return {
      ...pet, x, elapsed: reachedEdge || arrived ? pet.duration : elapsed,
      chatCooldown: Math.max(0, pet.chatCooldown - dt),
      facing: turning ? pet.facing === 1 ? -1 as const : 1 as const : pet.facing,
      stride: pet.stride + (walkingOrRunning || flying ? Math.abs(x - pet.x) * 64 / pace : 0),
    }
  })

  for (let i = 0; i < next.length; i++) {
    const pet = next[i]
    if (paused.has(pet.id) || pet.action === 'sleep' || pet.elapsed < pet.duration) continue
    const nearby = reduced ? undefined : seats?.get(pet.id)
    if (nearby?.length) {
      const seat = nearby.find(spot => Math.abs(pet.x - spot.position) <= spot.reach)
      if (seat && pet.action !== 'sit' && (pet.seeking !== undefined || random() < SEAT_SIT_CHANCE)) {
        next[i] = { ...pet, action: 'sit', elapsed: 0, duration: SEAT_SIT[0] + random() * (SEAT_SIT[1] - SEAT_SIT[0]), partner: undefined, seeking: undefined }
        continue
      }
      if (!seat && pet.action !== 'talk' && random() < SEEK_CHANCE) {
        const { position } = nearby[Math.floor(random() * nearby.length)]
        next[i] = {
          ...pet, action: 'walk', facing: position >= pet.x ? 1 : -1, elapsed: 0, partner: undefined, seeking: position,
          duration: Math.min(22, Math.abs(position - pet.x) / (WALK_SPEED * pace) + 0.5),
        }
        continue
      }
    }
    if (isSocial(pet) && next.length > 1 && random() < 0.55) {
      const partnerIndex = next.findIndex(other => {
        const distance = Math.abs(pet.x - other.x)
        return other.id !== pet.id && !paused.has(other.id) && isSocial(other) && distance >= 0.055 * pace && distance <= CHAT_DISTANCE * pace
      })
      if (partnerIndex !== -1) {
        const partner = next[partnerIndex]
        next[i] = startChat(pet, partner, false)
        next[partnerIndex] = startChat(partner, pet, true)
        continue
      }
    }
    const choices = reduced ? ['look', 'sit'] as const : ACTIONS
    const picked = pet.action === 'talk' ? 'look' : choices[Math.floor(random() * choices.length)]
    const action = pet.flies && (picked === 'run' || picked === 'jump') ? 'fly' : picked
    const [min, max] = DURATIONS[action]
    const moving = action === 'walk' || action === 'run' || action === 'jump' || action === 'fly'
    const facing = moving ? pet.x <= 0.06 ? 1 : pet.x >= 0.94 ? -1 : random() < 0.7 ? pet.facing : pet.facing === 1 ? -1 : 1 : pet.facing
    next[i] = { ...pet, action, facing, elapsed: 0, duration: min + random() * (max - min), partner: undefined, seeking: undefined }
    if (action === 'fly') next[i].altitude = 0.5 + random() * 0.5
  }
  return next
}

// Two lovers run to either side of the nest, then face each other. Sleepers mate where they lie.
export function courtGardenPets(
  pets: readonly GardenActivity[], pair: readonly [string, string], nest: number, dt: number, reduced: boolean, pace = 1,
): { pets: GardenActivity[]; met: boolean } {
  const lovers = pair.map(id => pets.find(pet => pet.id === id))
  if (!lovers[0] || !lovers[1]) return { pets: [...pets], met: true }
  const [left, right] = lovers[0].x <= lovers[1].x ? lovers : [lovers[1], lovers[0]]
  const spots = new Map([[left!.id, Math.max(0, nest - COURTING_GAP * pace)], [right!.id, Math.min(1, nest + COURTING_GAP * pace)]])
  const asleep = left!.action === 'sleep' || right!.action === 'sleep'
  let met = true
  const next = pets.map(pet => {
    const spot = spots.get(pet.id)
    if (spot === undefined || asleep) return pet
    const gap = spot - pet.x
    const step = reduced ? Math.abs(gap) : RUN_SPEED * pace * dt
    if (Math.abs(gap) > step) {
      met = false
      const x = pet.x + Math.sign(gap) * step
      return { ...pet, x, action: 'run' as const, facing: gap > 0 ? 1 as const : -1 as const,
        stride: pet.stride + step * 64 / pace, elapsed: 0, duration: 1, partner: undefined, seeking: undefined }
    }
    return { ...pet, x: spot, action: 'look' as const, facing: pet.id === left!.id ? 1 as const : -1 as const,
      elapsed: 0, duration: 1.4, partner: undefined }
  })
  return { pets: next, met }
}
