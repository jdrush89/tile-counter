import { SKATE_PERIOD, skatePhaseRate, skateReach, skateSwing, spinScale } from './garden-skate.ts'
import type { GardenPark } from './garden-terrain.ts'

type Activity = 'walk' | 'look' | 'sit' | 'run' | 'jump' | 'fly' | 'talk' | 'eat' | 'sleep' | 'ride' | 'skate'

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
  // Stacking: the animal this one is walking over to climb, the one it stands on, and the one standing on it.
  mount?: string
  carrier?: string
  carrying?: string
  // Skateboarding skill, 0 to 100; whether the animal is heading to the skate park; and where it is in its swing there.
  skill?: number
  park?: boolean
  phase?: number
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
  walk: [2, 4], look: [1.4, 2.6], sit: [2.4, 4.2], run: [0.85, 1.5], jump: [0.65, 0.85], fly: [4, 7], ride: [7, 12],
} as const
const ACTIONS = ['walk', 'walk', 'walk', 'look', 'look', 'sit', 'sit', 'run', 'jump'] as const
const SEEK_CHANCE = 0.14
const SEAT_SIT_CHANCE = 0.55
const SEAT_SIT = [4.5, 8] as const
const STACK_CHANCE = 0.08
const STACK_REACH = 0.2
// Bottom, middle and top.
const STACK_HEIGHT = 3
// Carrying slows an animal down a little.
const LADEN = 0.75
// Better skaters head to the skate park more often, and sometimes go again.
const SKATE_NEAR = 0.16
const SKATE_FAR = 0.025
const SKATE_AGAIN = 0.35
const SKATE_NEARBY = 0.3

type Seat = { position: number; reach: number }
// Sprite IDs of animals that fly around the Garden.
// Bird, Dragon, Griffin, Owl, Bat, Butterfly, Bee, Phoenix, Parrot, Ladybug
const FLIERS = new Set([3, 8, 9, 35, 36, 37, 38, 51, 62, 67])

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
  'Boing boing!', 'Grrumble!', 'Nom nom!', 'Whinny!', 'Hrumph!', 'Ooh ooh ah ah!', 'Quack!', 'Squonk!',
  'Pretty bird!', 'May-awe!', 'Arf arf!', 'Eee-eee!', 'Bloop!', 'Click!', 'Skitter!', 'Baa!',
  'Ptoo!', 'Rawr!', 'Awoooo!', 'Fweee!',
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

// How a skater looks: how high it is above a lip in pipe widths, its horizontal scale as it spins in the air, and its board's flip.
export function getGardenSkate(pet: GardenActivity) {
  if (pet.action !== 'skate') return
  const { u, lift, air } = skateSwing(pet.phase ?? 0, skateReach(pet.skill ?? 0, pet.elapsed, pet.duration))
  const tricky = (pet.skill ?? 0) >= 70 && Math.floor((pet.phase ?? 0) / Math.PI) % 2 === 1
  return {
    lift: lift * 0.6,
    spin: air < 0 ? pet.facing : spinScale(Math.sign(u), 1, air),
    flip: air >= 0 && tricky ? Math.cos(2 * Math.PI * air) : 1,
  }
}

export function isGardenSpeaking(pet: GardenActivity) {
  return pet.action === 'talk' && (pet.replies ? pet.elapsed >= 1.15 && pet.elapsed < 2.05 : pet.elapsed >= 0.15 && pet.elapsed < 1.05)
}

function isStacked(pet: GardenActivity) {
  return pet.mount !== undefined || pet.carrier !== undefined || pet.carrying !== undefined
}

function isSocial(pet: GardenActivity) {
  return pet.chatCooldown === 0 && !isStacked(pet) && (pet.action === 'walk' || pet.action === 'look' || pet.action === 'sit')
}

function hopOff(pet: GardenActivity, random: () => number): GardenActivity {
  return { ...pet, action: 'jump', carrier: undefined, elapsed: 0, duration: DURATIONS.jump[1], facing: random() < 0.5 ? -1 : 1 }
}

// How many animals stand under this one.
function stackDepth(pet: GardenActivity, byId: ReadonlyMap<string, GardenActivity>) {
  let depth = 0
  for (let below = pet; below.action === 'ride' && below.carrier !== undefined && depth < STACK_HEIGHT; depth++) {
    const next = byId.get(below.carrier)
    if (!next) break
    below = next
  }
  return depth
}

// Undoes any half of a stack whose other half has gone off to eat, sleep, court or be carried.
function settleStacks(pets: readonly GardenActivity[], random: () => number) {
  const byId = new Map(pets.map(pet => [pet.id, pet]))
  return pets.map(pet => {
    let next = pet
    if (pet.carrier !== undefined || pet.action === 'ride') {
      const below = pet.carrier === undefined ? undefined : byId.get(pet.carrier)
      if (pet.action !== 'ride' || !below || below.action === 'sleep' || below.carrying !== pet.id) {
        next = pet.action === 'ride' ? hopOff(pet, random) : { ...pet, carrier: undefined }
      }
    }
    if (pet.mount !== undefined) {
      const target = byId.get(pet.mount)
      if (pet.action !== 'walk' || !target || target.action === 'sleep' || target.carrying !== pet.id) next = { ...next, mount: undefined }
    }
    if (pet.carrying !== undefined) {
      const above = byId.get(pet.carrying)
      const held = above && (above.action === 'ride' ? above.carrier === pet.id : above.action === 'walk' && above.mount === pet.id)
      if (!held || pet.action === 'sleep') next = { ...next, carrying: undefined }
    }
    return next
  })
}

// Lets go of any stacks these animals are part of, as when one is picked up.
export function unstackGardenPets(pets: readonly GardenActivity[], ids: ReadonlySet<string>, random = Math.random): GardenActivity[] {
  if (!ids.size || !pets.some(pet => isStacked(pet) && (ids.has(pet.id) || [pet.mount, pet.carrier, pet.carrying].some(id => id !== undefined && ids.has(id))))) return [...pets]
  return settleStacks(pets.map(pet => {
    if (!ids.has(pet.id) || !isStacked(pet)) return pet
    const free = { ...pet, mount: undefined, carrier: undefined, carrying: undefined }
    return pet.action === 'ride' || pet.mount !== undefined ? { ...free, action: 'look' as const, elapsed: 0, duration: 1.2 } : free
  }), random)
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
  parks?: ReadonlyMap<string, GardenPark>,
): GardenActivity[] {
  pets = settleStacks(pets, random)
  const before = new Map(pets.map(pet => [pet.id, pet]))
  const awake = new Set(pets.filter(pet => pet.action !== 'sleep').map(pet => pet.id))
  const next = pets.map(pet => {
    if (pet.partner && (paused.has(pet.id) || paused.has(pet.partner) || !awake.has(pet.partner))) {
      return { ...pet, action: 'look' as const, partner: undefined, elapsed: 0, duration: 1.4 }
    }
    if (paused.has(pet.id) || pet.action === 'sleep') return pet
    const elapsed = Math.min(pet.duration, pet.elapsed + dt)
    if (pet.action === 'skate') {
      const park = parks?.get(pet.id)
      if (!park || reduced) return { ...pet, action: 'look' as const, elapsed: 0, duration: 1.2, phase: undefined }
      const before = skateSwing(pet.phase ?? 0, skateReach(pet.skill ?? 0, pet.elapsed, pet.duration))
      const phase = (pet.phase ?? 0) + (elapsed - pet.elapsed) * skatePhaseRate(before.lift)
      const { u, heading } = skateSwing(phase, skateReach(pet.skill ?? 0, elapsed, pet.duration))
      return {
        ...pet, elapsed, phase, facing: heading, chatCooldown: Math.max(0, pet.chatCooldown - dt),
        x: Math.max(0, Math.min(1, park.center + Math.max(-1, Math.min(1, u)) * park.reach)),
      }
    }
    const speed = (reduced ? 0 : pet.action === 'walk' ? WALK_SPEED : pet.action === 'run' ? RUN_SPEED
      : pet.action === 'fly' ? FLY_SPEED : pet.action === 'jump' ? WALK_SPEED * 0.7 : 0) * (pet.carrying === undefined ? 1 : LADEN)
    let x = Math.max(0, Math.min(1, pet.x + speed * pace * (elapsed - pet.elapsed) * pet.facing))
    const flying = pet.action === 'fly'
    // Fliers turn back at the edge of the Garden instead of landing there.
    const turning = !reduced && (pet.action === 'look' && pet.elapsed < pet.duration / 2 && elapsed >= pet.duration / 2
      || flying && (pet.facing === 1 ? x === 1 : x === 0))
    const walkingOrRunning = pet.action === 'walk' || pet.action === 'run'
    const goal = pet.seeking ?? (pet.mount === undefined ? undefined : before.get(pet.mount)?.x)
    const arrived = pet.action === 'walk' && goal !== undefined && (x - goal) * pet.facing >= 0
    if (arrived) x = goal
    const reachedEdge = speed > 0 && walkingOrRunning && (pet.facing === 1 ? x === 1 : x === 0)
    return {
      ...pet, x, elapsed: reachedEdge || arrived ? pet.duration : elapsed,
      chatCooldown: Math.max(0, pet.chatCooldown - dt),
      facing: turning ? pet.facing === 1 ? -1 as const : 1 as const : pet.facing,
      stride: pet.stride + (walkingOrRunning || flying ? Math.abs(x - pet.x) * 64 / pace : 0),
    }
  })

  for (let i = 0; i < next.length; i++) {
    let pet = next[i]
    if (paused.has(pet.id) || pet.action === 'sleep' || pet.elapsed < pet.duration) continue
    const find = (id?: string) => id === undefined ? -1 : next.findIndex(other => other.id === id)
    if (pet.action === 'ride') {
      // The top of a stack climbs down first.
      if (pet.carrying !== undefined) next[i] = { ...pet, elapsed: 0, duration: 1.5 }
      else {
        const below = find(pet.carrier)
        next[i] = hopOff(pet, random)
        if (below !== -1 && next[below].carrying === pet.id) next[below] = { ...next[below], carrying: undefined }
      }
      continue
    }
    if (pet.mount !== undefined) {
      const target = find(pet.mount)
      const other = next[target]
      if (other && other.carrying === pet.id && Math.abs(other.x - pet.x) <= 0.05 * pace) {
        next[i] = { ...pet, action: 'ride', mount: undefined, carrier: other.id, x: other.x, facing: other.facing, elapsed: 0,
          duration: DURATIONS.ride[0] + random() * (DURATIONS.ride[1] - DURATIONS.ride[0]), partner: undefined, seeking: undefined }
      } else {
        next[i] = { ...pet, action: 'look', mount: undefined, elapsed: 0, duration: 1.2 }
        if (other?.carrying === pet.id) next[target] = { ...other, carrying: undefined }
      }
      continue
    }
    if (pet.carrying !== undefined) {
      // A carrier waits for its rider to climb on, then wanders about with it.
      const climbing = next[find(pet.carrying)]?.action !== 'ride'
      const action = climbing || random() < 0.3 ? 'look' : 'walk'
      const [min, max] = DURATIONS[action]
      const facing = action === 'look' ? pet.facing : pet.x <= 0.06 ? 1 : pet.x >= 0.94 ? -1 : random() < 0.7 ? pet.facing : pet.facing === 1 ? -1 : 1
      next[i] = { ...pet, action, facing, elapsed: 0, duration: climbing ? 0.6 : min + random() * (max - min), partner: undefined, seeking: undefined }
      continue
    }
    const park = reduced || pet.carrying !== undefined || pet.mount !== undefined ? undefined : parks?.get(pet.id)
    if (park && pet.park && Math.abs(pet.x - park.center) <= 0.02 * pace) {
      next[i] = { ...pet, action: 'skate', park: undefined, seeking: undefined, partner: undefined, x: park.center, phase: 0,
        facing: 1, elapsed: 0, duration: SKATE_PERIOD * (2.5 + Math.floor(random() * 3)) }
      continue
    }
    if (pet.park) pet = next[i] = { ...pet, park: undefined }
    if (park && pet.action !== 'talk') {
      const distance = Math.abs(park.center - pet.x)
      const chance = pet.action === 'skate' ? SKATE_AGAIN : distance <= SKATE_NEARBY * pace ? SKATE_NEAR : SKATE_FAR
      if (random() < chance * (0.5 + (pet.skill ?? 0) / 100)) {
        next[i] = pet.action === 'skate'
          ? { ...pet, phase: 0, elapsed: 0, duration: SKATE_PERIOD * (2.5 + Math.floor(random() * 3)) }
          : { ...pet, action: 'walk', park: true, seeking: park.center, facing: park.center >= pet.x ? 1 : -1, elapsed: 0, partner: undefined,
            duration: Math.min(40, distance / (WALK_SPEED * pace) + 0.5) }
        continue
      }
    }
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
    if (!reduced && next.length > 1 && pet.action !== 'talk' && random() < STACK_CHANCE) {
      const byId = new Map(next.map(other => [other.id, other]))
      let target = -1
      next.forEach((other, index) => {
        const distance = Math.abs(other.x - pet.x)
        if (other.id === pet.id || paused.has(other.id) || other.carrying !== undefined || other.mount !== undefined
          || !(other.action === 'walk' || other.action === 'look' || other.action === 'ride') || other.seeking !== undefined
          || distance > STACK_REACH * pace || stackDepth(other, byId) >= STACK_HEIGHT - 1) return
        if (target === -1 || distance < Math.abs(next[target].x - pet.x)) target = index
      })
      if (target !== -1) {
        const other = next[target]
        const approach = Math.abs(other.x - pet.x) / (WALK_SPEED * pace)
        next[i] = { ...pet, action: 'walk', mount: other.id, facing: other.x >= pet.x ? 1 : -1, elapsed: 0,
          duration: approach * 2 + 1, partner: undefined, seeking: undefined }
        next[target] = other.action === 'ride' ? { ...other, carrying: pet.id }
          : { ...other, carrying: pet.id, action: 'look', elapsed: 0, duration: approach + 0.6, partner: undefined, seeking: undefined }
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
  // Riders move with whatever they stand on, all the way up the stack.
  for (let level = 0; level < STACK_HEIGHT; level++) {
    const byId = new Map(next.map(pet => [pet.id, pet]))
    for (let i = 0; i < next.length; i++) {
      const below = next[i].action === 'ride' && next[i].carrier !== undefined ? byId.get(next[i].carrier!) : undefined
      if (below && (below.x !== next[i].x || below.facing !== next[i].facing)) next[i] = { ...next[i], x: below.x, facing: below.facing }
    }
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
