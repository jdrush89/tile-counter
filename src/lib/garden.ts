import { assignGardenStats, GARDEN_STAT_KEYS, type GardenStats } from './garden-stats.ts'

export type GardenGender = 'female' | 'male'
export type GardenPet = {
  animalId: number; hatchedAt: number; name?: string; gender?: GardenGender
  lastRubbedAt?: number; lastFedAt?: number
  stats?: GardenStats; paletteId?: number
  // When the animal was released. Its record stays so a sync from another device can't bring it back.
  releasedAt?: number
}
export type AdoptedPet = GardenPet & { visitDay: number }
export type GardenBrood = {
  id: string; laidAt: number; animalId: number; paletteId: number; gender: GardenGender
  stats: GardenStats; rubs: number[]; child?: GardenPet
}
export type PetGarden = GardenPet & { kind: 'pet'; adopted?: AdoptedPet[]; broods?: GardenBrood[] }

export type GardenState =
  | { kind: 'egg'; animalId: number }
  | PetGarden

export const HATCH_TIME_MS = 5_000
export const GARDEN_DAY_MS = 86_400_000
export const MAX_GARDEN_NAME_LENGTH = 30
export const BREED_INTERVAL_MS = 30_000
const RUB_BUCKET_MS = 5 * 60_000
const WARM_MS = 60 * 60_000
const WARM_SPEED_BONUS = 0.125
const broodDay = (brood: GardenBrood) => Math.floor(brood.laidAt / GARDEN_DAY_MS)

export function getGardenPetStats(pet: GardenPet & { visitDay?: number }, starterHatchedAt: number): GardenStats {
  if (pet.stats && GARDEN_STAT_KEYS.every(key => pet.stats![key])) return pet.stats
  // Saves from before a stat was added keep their rolls and get the new stat rolled in.
  return {
    ...assignGardenStats(pet.animalId, pet.visitDay === undefined
      ? `starter:${pet.hatchedAt}`
      : `visitor:${starterHatchedAt}:${pet.visitDay}`),
    ...pet.stats,
  }
}

export function hatchGardenPet(animalId: number, hatchedAt: number, gender: GardenGender): PetGarden {
  const pet = { kind: 'pet' as const, animalId, hatchedAt, gender }
  return { ...pet, stats: getGardenPetStats(pet, hatchedAt) }
}
const CARE_DRAIN_DAYS = { lastRubbedAt: 14, lastFedAt: 7 } as const
export type GardenCare = keyof typeof CARE_DRAIN_DAYS

export function getGardenCare(pet: GardenPet, now: number) {
  const level = (field: GardenCare) => {
    const elapsed = Math.max(0, now - (pet[field] ?? pet.hatchedAt))
    return Math.max(0, 100 - 100 * elapsed / (CARE_DRAIN_DAYS[field] * GARDEN_DAY_MS))
  }
  return { happiness: level('lastRubbedAt'), hunger: Math.round(level('lastFedAt')) }
}

export function careForGardenPets(garden: GardenState | undefined, ids: readonly string[], field: GardenCare, at: number) {
  if (garden?.kind !== 'pet') return garden
  const update = <T extends GardenPet>(pet: T): T =>
    at > (pet[field] ?? pet.hatchedAt) ? { ...pet, [field]: at } : pet
  const starter = ids.includes('starter') ? update(garden) : garden
  const adopted = garden.adopted?.map(pet => ids.includes(String(pet.visitDay)) ? update(pet) : pet)
  const broods = garden.broods?.map(brood => {
    if (!brood.child || !ids.includes(brood.id)) return brood
    const child = update(brood.child)
    return child === brood.child ? brood : { ...brood, child }
  })
  const changedAdoptions = adopted?.some((pet, index) => pet !== garden.adopted?.[index])
  const changedBroods = broods?.some((brood, index) => brood !== garden.broods?.[index])
  return changedAdoptions || changedBroods ? {
    ...starter, ...(changedAdoptions ? { adopted } : {}), ...(changedBroods ? { broods } : {}),
  } : starter
}

function mergeCare(a: GardenPet, b: GardenPet) {
  return {
    ...(a.lastRubbedAt !== undefined || b.lastRubbedAt !== undefined
      ? { lastRubbedAt: Math.max(a.lastRubbedAt ?? 0, b.lastRubbedAt ?? 0) } : {}),
    ...(a.lastFedAt !== undefined || b.lastFedAt !== undefined
      ? { lastFedAt: Math.max(a.lastFedAt ?? 0, b.lastFedAt ?? 0) } : {}),
  }
}

export function getGardenGender(pet: GardenPet): GardenGender {
  if (pet.gender) return pet.gender
  const seed = Math.imul(pet.animalId + 1, 0x9e3779b1) ^ Math.floor(pet.hatchedAt / GARDEN_DAY_MS)
  return (seed >>> 0) % 2 === 0 ? 'female' : 'male'
}

const NAME_STARTS = [
  'Bam', 'Bibble', 'Bim', 'Blip', 'Boggle', 'Bonk', 'Bumble', 'Chonk', 'Crim', 'Dap',
  'Dibble', 'Dink', 'Dort', 'Dumple', 'Fidge', 'Fizz', 'Flump', 'Frizzle', 'Gibble', 'Glim',
  'Gob', 'Gub', 'Higgle', 'Hob', 'Jib', 'Kip', 'Lump', 'Mim', 'Mop', 'Nib',
  'Noodle', 'Pip', 'Plonk', 'Quibble', 'Scrim', 'Snib', 'Squir', 'Tibble', 'Wobble', 'Zib',
]
const NAME_ENDS = [
  'ball', 'bean', 'bert', 'bo', 'bob', 'boots', 'bottom', 'bun', 'by', 'cakes', 'doodle',
  'dorf', 'drop', 'ette', 'fin', 'fizz', 'foot', 'kins', 'le', 'let', 'loo', 'muffin',
  'nip', 'noodle', 'o', 'puff', 'sby', 'snout', 'sprout', 'tsy', 'wick', 'wort',
]
const GARDEN_NAMES = ['Dort', ...NAME_STARTS.flatMap(start => NAME_ENDS.map(end => start + end))]
const nameKey = (name: string) => name.trim().normalize('NFC').toLowerCase()

export function generateGardenName(usedNames: readonly string[], random = Math.random) {
  const taken = new Set(usedNames.map(nameKey))
  const start = Math.floor(random() * GARDEN_NAMES.length)
  for (let offset = 0; offset < GARDEN_NAMES.length; offset++) {
    const candidate = GARDEN_NAMES[(start + offset) % GARDEN_NAMES.length]
    if (!taken.has(nameKey(candidate))) return candidate
  }
  const base = GARDEN_NAMES[start]
  let suffix = 2
  while (taken.has(nameKey(`${base} ${suffix}`))) suffix++
  return `${base} ${suffix}`
}

export function getNamedGardenAdoptions(garden: PetGarden) {
  // Released animals give up their names.
  const named = new Set(garden.name && !garden.releasedAt ? [nameKey(garden.name)] : [])
  const taken = [...named]
  for (const pet of garden.adopted ?? []) if (pet.name) taken.push(nameKey(pet.name))
  return (garden.adopted ?? []).map(pet => {
    if (pet.releasedAt) return pet
    const key = pet.name && nameKey(pet.name)
    if (pet.name && key && !named.has(key)) {
      named.add(key)
      return { ...pet, name: pet.name }
    }
    const seed = Math.imul(pet.visitDay, 0x9e3779b1) ^ pet.animalId
    const name = generateGardenName(taken, () => (seed >>> 0) / 0x1_0000_0000)
    taken.push(name)
    return { ...pet, name }
  })
}

export function validateGardenName(name: string, pets: readonly GardenPet[]) {
  if (!name.trim()) return 'Enter a name for your animal.'
  if (name.trim().length > MAX_GARDEN_NAME_LENGTH) return `Use ${MAX_GARDEN_NAME_LENGTH} characters or fewer.`
  if (pets.some(pet => pet.name && nameKey(pet.name) === nameKey(name))) return 'That name is already in your garden.'
}

// Adult width in CSS pixels, days to juvenile, and total days to adult.
export const GARDEN_SPECIES = [
  [88, 3, 10], [68, 3, 9], [54, 2, 7], [47, 2, 6], [72, 4, 12],
  [142, 5, 16], [158, 6, 18], [120, 5, 15], [224, 7, 24], [170, 6, 20],
  [188, 6, 22], [51, 2, 6], [48, 2, 7], [168, 6, 18], [244, 7, 25],
  [105, 4, 13], [234, 7, 23], [168, 5, 17], [83, 4, 12], [174, 6, 19],
  [256, 8, 26], [72, 3, 9], [37, 2, 8], [31, 1, 4], [58, 2, 8],
  [163, 5, 17], [64, 3, 10], [49, 2, 7], [151, 5, 16], [113, 4, 13],
  [42, 2, 6], [92, 3, 10], [78, 3, 9], [40, 2, 6], [62, 3, 10],
  [52, 2, 8], [46, 2, 6], [36, 1, 4], [30, 1, 4], [70, 4, 14],
  [84, 3, 10], [44, 2, 7], [236, 8, 26], [200, 7, 22], [150, 5, 16],
  [168, 6, 18], [86, 3, 9], [150, 5, 15], [82, 4, 14], [40, 2, 7],
  [66, 3, 9], [160, 6, 20], [58, 2, 8], [34, 1, 5], [104, 4, 13],
  [58, 3, 10], [118, 5, 15], [160, 5, 17], [196, 7, 22], [70, 3, 10],
  [50, 2, 6], [76, 3, 10], [46, 2, 7], [96, 3, 10], [100, 4, 12],
  [150, 5, 16], [42, 1, 4], [28, 1, 3], [36, 1, 5], [82, 3, 9],
  [118, 4, 14], [154, 5, 16], [104, 4, 12], [184, 6, 20],
] as const

const GARDEN_STAGE_SCALE = { Baby: 0.53, Juvenile: 0.76, Adult: 1 } as const

// Visitors arrive as juveniles, so this is the widest any visitor at the gate can be.
export const GARDEN_WIDEST_VISITOR = Math.max(...GARDEN_SPECIES.map(([adultWidth]) => Math.round(adultWidth * GARDEN_STAGE_SCALE.Juvenile)))

export function getGardenGrowth(pet: GardenPet, now: number) {
  const [adultWidth, juvenileDays, adultDays] = GARDEN_SPECIES[pet.animalId]
  const age = Math.max(0, now - pet.hatchedAt)
  const stage = age >= adultDays * GARDEN_DAY_MS ? 'Adult' : age >= juvenileDays * GARDEN_DAY_MS ? 'Juvenile' : 'Baby'
  return {
    stage,
    width: Math.round(adultWidth * GARDEN_STAGE_SCALE[stage]),
    nextStageAt: stage === 'Adult' ? undefined : pet.hatchedAt + (stage === 'Baby' ? juvenileDays : adultDays) * GARDEN_DAY_MS,
  }
}

function getEveryGardenPet(garden: PetGarden): { id: string; pet: GardenPet }[] {
  return [
    { id: 'starter', pet: garden },
    ...getNamedGardenAdoptions(garden).map(pet => ({ id: String(pet.visitDay), pet })),
    ...(garden.broods ?? []).flatMap(({ id, child }) => child ? [{ id, pet: child }] : []),
  ]
}

export function getGardenResidents(garden: PetGarden) {
  return getEveryGardenPet(garden).filter(({ pet }) => !pet.releasedAt)
}

function setReleasedAt<T extends GardenPet>(pet: T, at?: number): T {
  const { releasedAt: _, ...rest } = pet
  return (at === undefined ? rest : { ...rest, releasedAt: at }) as T
}

function setGardenPetRelease(garden: PetGarden, id: string, at?: number): PetGarden {
  if (id === 'starter') return setReleasedAt(garden, at)
  return {
    ...garden,
    ...(garden.adopted && { adopted: garden.adopted.map(pet => String(pet.visitDay) === id ? setReleasedAt(pet, at) : pet) }),
    ...(garden.broods && { broods: garden.broods.map(egg => egg.id === id && egg.child ? { ...egg, child: setReleasedAt(egg.child, at) } : egg) }),
  }
}

// Lets an animal go back to the wild for good. The last animal in the Garden can't be released.
export function releaseGardenPet(garden: GardenState | undefined, id: string, at: number): GardenState | undefined {
  if (garden?.kind !== 'pet') return garden
  const residents = getGardenResidents(garden)
  if (residents.length < 2 || !residents.some(resident => resident.id === id)) return garden
  return setGardenPetRelease(garden, id, at)
}

// Releases made on two devices could otherwise empty the Garden, so the last one released stays.
function keepGardenResident(garden: PetGarden): PetGarden {
  if (getGardenResidents(garden).length) return garden
  const latest = getEveryGardenPet(garden).reduce((a, b) => (b.pet.releasedAt ?? 0) > (a.pet.releasedAt ?? 0) ? b : a)
  return setGardenPetRelease(garden, latest.id)
}

export function tryGardenBreeding(garden: PetGarden, now: number, random = Math.random): GardenBrood | undefined {
  if (!canLayGardenEgg(garden, now)) return
  const adults = getGardenResidents(garden).filter(({ pet }) => getGardenGrowth(pet, now).stage === 'Adult')
  const mothers = adults.filter(({ pet }) => getGardenGender(pet) === 'female')
  const fathers = adults.filter(({ pet }) => getGardenGender(pet) === 'male')
  if (!mothers.length || !fathers.length || random() >= 0.02) return
  const mother = mothers[Math.floor(random() * mothers.length)].pet
  const father = fathers[Math.floor(random() * fathers.length)].pet
  return breedGardenPair(garden, mother, father, now, random)
}

export function breedGardenPair(garden: PetGarden, mother: GardenPet, father: GardenPet, now: number, random = Math.random): GardenBrood | undefined {
  if (!canLayGardenEgg(garden, now)) return
  const [type, donor] = random() < 0.5 ? [mother, father] : [father, mother]
  const id = `egg:${crypto.randomUUID()}`
  const stats = assignGardenStats(type.animalId, id, false)
  if (random() < 0.35) {
    const key = GARDEN_STAT_KEYS[Math.floor(random() * GARDEN_STAT_KEYS.length)]
    stats[key].current += Math.floor(getGardenPetStats(donor, garden.hatchedAt)[key].affinity / 20)
  }
  return {
    id, laidAt: now, animalId: type.animalId, paletteId: donor.paletteId ?? donor.animalId,
    gender: random() < 0.5 ? 'female' : 'male', stats, rubs: [],
  }
}

function canLayGardenEgg(garden: PetGarden, at: number) {
  return !garden.broods?.some(brood => !brood.child || at - brood.laidAt < GARDEN_DAY_MS)
}

// Every egg hatches within a day of being laid, so the nest is free a day after the newest one.
export function getNextGardenEggTime(garden: PetGarden) {
  return Math.max(0, ...(garden.broods ?? []).map(brood => brood.laidAt + GARDEN_DAY_MS))
}

export function layGardenEgg(garden: GardenState | undefined, egg: GardenBrood) {
  return garden?.kind === 'pet' && canLayGardenEgg(garden, egg.laidAt)
    ? { ...garden, broods: [...(garden.broods ?? []), egg] } : garden
}

function mergeRubs(rubs: number[], laidAt: number) {
  const buckets = new Map<number, number>()
  for (const at of rubs) {
    if (at < laidAt || at >= laidAt + GARDEN_DAY_MS) continue
    const bucket = Math.floor((at - laidAt) / RUB_BUCKET_MS)
    buckets.set(bucket, Math.min(at, buckets.get(bucket) ?? at))
  }
  return [...buckets.values()].sort((a, b) => a - b)
}

export function rubGardenEgg(garden: GardenState | undefined, id: string, at: number) {
  if (garden?.kind !== 'pet') return garden
  const egg = garden.broods?.find(brood => brood.id === id && !brood.child)
  if (!egg || at >= getGardenEggHatchTime(egg)) return garden
  const rubs = mergeRubs([...egg.rubs, at], egg.laidAt)
  if (rubs.length === egg.rubs.length && rubs.every((rub, i) => rub === egg.rubs[i])) return garden
  return { ...garden, broods: garden.broods?.map(brood => brood === egg ? { ...egg, rubs } : brood) }
}

export function getGardenEggWarmth(egg: GardenBrood, now: number) {
  let last: number | undefined
  for (const at of egg.rubs) {
    if (at > now) break
    last = at
  }
  return last === undefined ? 0 : Math.max(0, 100 * (1 - (now - last) / WARM_MS))
}

export function getGardenEggHatchTime(egg: GardenBrood) {
  let time = egg.laidAt
  let remaining = GARDEN_DAY_MS
  let warmUntil = time
  for (const at of egg.rubs) {
    const warmTime = Math.max(0, Math.min(at, warmUntil) - time)
    const progress = at - time + warmTime * WARM_SPEED_BONUS
    if (progress >= remaining) break
    remaining -= progress
    time = at
    warmUntil = at + WARM_MS
  }
  const warmTime = Math.max(0, warmUntil - time)
  return time + Math.ceil(Math.max(remaining / (1 + WARM_SPEED_BONUS), remaining - warmTime * WARM_SPEED_BONUS))
}

export function hatchGardenBroods(garden: GardenState | undefined, now: number) {
  if (garden?.kind !== 'pet' || !garden.broods?.some(egg => !egg.child && getGardenEggHatchTime(egg) <= now)) return garden
  return { ...garden, broods: garden.broods.map(egg => {
    if (egg.child) return egg
    const hatchedAt = getGardenEggHatchTime(egg)
    if (hatchedAt > now) return egg
    const { animalId, paletteId, gender, stats } = egg
    return { ...egg, child: { animalId, paletteId, gender, stats, hatchedAt } }
  }) }
}

// A species that already lives in the Garden is this much less likely to visit.
const RESIDENT_SPECIES_WEIGHT = 0.1

// Any species can visit. Uses the Garden as it was when the day began, so the visitor stays the same all day.
function pickWildSpecies(garden: PetGarden, visitDay: number, roll: number) {
  const dayStart = visitDay * GARDEN_DAY_MS
  const resident = new Set(getEveryGardenPet(garden)
    .filter(({ id, pet }) => (id === 'starter' || pet.hatchedAt < dayStart) && (pet.releasedAt ?? Infinity) >= dayStart)
    .map(({ pet }) => pet.animalId))
  const weights = GARDEN_SPECIES.map((_, id) => resident.has(id) ? RESIDENT_SPECIES_WEIGHT : 1)
  let target = roll * weights.reduce((sum, weight) => sum + weight, 0)
  const index = weights.findIndex(weight => (target -= weight) < 0)
  return index === -1 ? weights.length - 1 : index
}

// The Garden's debug key passes an earlier day to bring that day's visitor back to the gate.
export function getGardenVisitor(garden: PetGarden, now: number, visitDay = Math.floor(now / GARDEN_DAY_MS)) {
  if (garden.adopted?.some(pet => pet.visitDay === visitDay)) return undefined

  const seed = Math.imul(visitDay + garden.animalId, 0x9e3779b1) ^ Math.floor(garden.hatchedAt / 1000)
  const animalId = pickWildSpecies(garden, visitDay, (Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) >>> 0) / 0x1_0000_0000)
  const hatchedAt = now - GARDEN_SPECIES[animalId][1] * GARDEN_DAY_MS
  const usedNames = getGardenResidents(garden).flatMap(({ pet }) => pet.name ? [pet.name] : [])
  const name = generateGardenName(usedNames, () => ((seed ^ (seed >>> 16)) >>> 0) / 0x1_0000_0000)
  const gender = (seed >>> 1) % 2 === 0 ? 'female' as const : 'male' as const
  const pet = { animalId, hatchedAt, visitDay, name, gender }
  return { ...pet, stats: getGardenPetStats(pet, garden.hatchedAt) }
}

export function adoptGardenVisitor(garden: PetGarden, visitDay: number, now: number, gateDay?: number): PetGarden | undefined {
  const visitor = getGardenVisitor(garden, now, gateDay)
  if (!visitor || visitor.visitDay !== visitDay) return undefined

  return {
    ...garden,
    adopted: [...getNamedGardenAdoptions(garden), { ...visitor, lastFedAt: now, lastRubbedAt: now }],
  }
}

export function mergeGardenAdoptions(local: PetGarden, remote: PetGarden): PetGarden {
  const pickName = (a?: string, b?: string) => a && b ? (a < b ? a : b) : a ?? b
  // A release on either device sticks.
  const released = (a?: number, b?: number) => {
    const at = a !== undefined && b !== undefined ? Math.min(a, b) : a ?? b
    return at === undefined ? {} : { releasedAt: at }
  }
  const pickGender = (a?: GardenGender, b?: GardenGender) =>
    a && b ? (a < b ? a : b) : a ?? b
  const adopted = new Map<number, AdoptedPet>()
  for (const pet of [...(local.adopted ?? []), ...(remote.adopted ?? [])]) {
    const previous = adopted.get(pet.visitDay)
    const first = !previous || pet.hatchedAt < previous.hatchedAt ||
      (pet.hatchedAt === previous.hatchedAt && pet.animalId < previous.animalId) ? pet : previous
    const sameAnimal = previous?.animalId === pet.animalId
    const name = sameAnimal ? pickName(previous.name, pet.name) : first.name
    const gender = sameAnimal ? pickGender(previous.gender, pet.gender) : first.gender
    const stats = first.stats ?? (sameAnimal ? previous.stats ?? pet.stats : undefined)
    adopted.set(pet.visitDay, {
      ...first,
      ...(sameAnimal ? mergeCare(previous, pet) : {}),
      ...(name ? { name } : {}),
      ...(gender ? { gender } : {}),
      ...(stats ? { stats } : {}),
      ...(sameAnimal ? released(previous.releasedAt, pet.releasedAt) : {}),
    })
  }
  const name = pickName(local.name, remote.name)
  const gender = pickGender(local.gender, remote.gender)
  const stats = local.stats ?? remote.stats
  const broods = new Map<number, GardenBrood>()
  for (const egg of [...(local.broods ?? []), ...(remote.broods ?? [])]) {
    const day = broodDay(egg)
    const previous = broods.get(day)
    if (!previous) {
      broods.set(day, egg)
    } else if (egg.id === previous.id) {
      const child = previous.child ?? egg.child
      const merged = child && previous.child && egg.child ? {
        ...child, ...mergeCare(previous.child, egg.child),
        hatchedAt: Math.min(previous.child.hatchedAt, egg.child.hatchedAt),
        name: pickName(previous.child.name, egg.child.name),
        ...released(previous.child.releasedAt, egg.child.releasedAt),
      } : child
      broods.set(day, { ...previous, rubs: mergeRubs([...previous.rubs, ...egg.rubs], egg.laidAt), ...(merged ? { child: merged } : {}) })
    } else if ((!previous.child && egg.child) ||
      (Boolean(previous.child) === Boolean(egg.child) && (egg.laidAt < previous.laidAt ||
        (egg.laidAt === previous.laidAt && egg.id < previous.id)))) {
      broods.set(day, egg)
    }
  }
  const garden = {
    ...local,
    ...mergeCare(local, remote),
    ...(name ? { name } : {}),
    ...(gender ? { gender } : {}),
    ...(stats ? { stats } : {}),
    ...released(local.releasedAt, remote.releasedAt),
    ...(broods.size ? { broods: [...broods.values()].sort((a, b) => a.laidAt - b.laidAt) } : {}),
  }
  if (!adopted.size) return keepGardenResident(garden)
  return keepGardenResident({ ...garden, adopted: getNamedGardenAdoptions({ ...garden, adopted: [...adopted.values()].sort((a, b) => a.visitDay - b.visitDay) }) })
}

export function drawGardenEggs<T>(animals: readonly T[], random = Math.random) {
  const pool = [...animals]
  return Array.from({ length: Math.min(3, pool.length) }, () => pool.splice(Math.floor(random() * pool.length), 1)[0])
}

export function getRubProgress(progress: number, previous: number, now: number, activeUntil: number) {
  return Math.min(HATCH_TIME_MS, progress + Math.max(0, Math.min(now, activeUntil) - previous))
}
