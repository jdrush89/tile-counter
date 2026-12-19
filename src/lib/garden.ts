import { assignGardenStats, type GardenStats } from './garden-stats.ts'

export type GardenGender = 'female' | 'male'
export type GardenPet = {
  animalId: number; hatchedAt: number; name?: string; gender?: GardenGender
  lastRubbedAt?: number; lastFedAt?: number
  stats?: GardenStats
}
export type AdoptedPet = GardenPet & { visitDay: number }
export type PetGarden = GardenPet & { kind: 'pet'; adopted?: AdoptedPet[] }

export type GardenState =
  | { kind: 'egg'; animalId: number }
  | PetGarden

export const HATCH_TIME_MS = 5_000
export const GARDEN_DAY_MS = 86_400_000
export const MAX_GARDEN_NAME_LENGTH = 30

export function getGardenPetStats(pet: GardenPet & { visitDay?: number }, starterHatchedAt: number) {
  return pet.stats ?? assignGardenStats(pet.animalId, pet.visitDay === undefined
    ? `starter:${pet.hatchedAt}`
    : `visitor:${starterHatchedAt}:${pet.visitDay}`)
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
  return adopted?.some((pet, index) => pet !== garden.adopted?.[index]) ? { ...starter, adopted } : starter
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
  const named = new Set(garden.name ? [nameKey(garden.name)] : [])
  const taken = [...named]
  for (const pet of garden.adopted ?? []) if (pet.name) taken.push(nameKey(pet.name))
  return (garden.adopted ?? []).map(pet => {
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
] as const

export function getGardenGrowth(pet: GardenPet, now: number) {
  const [adultWidth, juvenileDays, adultDays] = GARDEN_SPECIES[pet.animalId]
  const age = Math.max(0, now - pet.hatchedAt)
  const stage = age >= adultDays * GARDEN_DAY_MS ? 'Adult' : age >= juvenileDays * GARDEN_DAY_MS ? 'Juvenile' : 'Baby'
  return {
    stage,
    width: Math.round(adultWidth * (stage === 'Baby' ? 0.53 : stage === 'Juvenile' ? 0.76 : 1)),
    nextStageAt: stage === 'Adult' ? undefined : pet.hatchedAt + (stage === 'Baby' ? juvenileDays : adultDays) * GARDEN_DAY_MS,
  }
}

// Choose land animals that fit comfortably in the space outside a gate.
const WILD_ANIMAL_IDS = [0, 1, 2, 3, 4, 7, 12, 17, 22, 29] as const

export function getGardenVisitor(garden: PetGarden, now: number) {
  const visitDay = Math.floor(now / GARDEN_DAY_MS)
  if (garden.adopted?.some(pet => pet.visitDay === visitDay)) return undefined

  const seed = Math.imul(visitDay + garden.animalId, 0x9e3779b1) ^ Math.floor(garden.hatchedAt / 1000)
  const animalId = WILD_ANIMAL_IDS[(seed >>> 0) % WILD_ANIMAL_IDS.length]
  const hatchedAt = now - GARDEN_SPECIES[animalId][1] * GARDEN_DAY_MS
  const usedNames = getNamedGardenAdoptions(garden).map(pet => pet.name)
  if (garden.name) usedNames.push(garden.name)
  const name = generateGardenName(usedNames, () => ((seed ^ (seed >>> 16)) >>> 0) / 0x1_0000_0000)
  const gender = (seed >>> 1) % 2 === 0 ? 'female' as const : 'male' as const
  const pet = { animalId, hatchedAt, visitDay, name, gender }
  return { ...pet, stats: getGardenPetStats(pet, garden.hatchedAt) }
}

export function adoptGardenVisitor(garden: PetGarden, visitDay: number, now: number): PetGarden | undefined {
  const visitor = getGardenVisitor(garden, now)
  if (!visitor || visitor.visitDay !== visitDay) return undefined

  return {
    ...garden,
    adopted: [...getNamedGardenAdoptions(garden), { ...visitor, lastFedAt: now, lastRubbedAt: now }],
  }
}

export function mergeGardenAdoptions(local: PetGarden, remote: PetGarden): PetGarden {
  const pickName = (a?: string, b?: string) => a && b ? (a < b ? a : b) : a ?? b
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
    })
  }
  const name = pickName(local.name, remote.name)
  const gender = pickGender(local.gender, remote.gender)
  const stats = local.stats ?? remote.stats
  const garden = {
    ...local,
    ...mergeCare(local, remote),
    ...(name ? { name } : {}),
    ...(gender ? { gender } : {}),
    ...(stats ? { stats } : {}),
  }
  if (!adopted.size) return garden
  return { ...garden, adopted: getNamedGardenAdoptions({ ...garden, adopted: [...adopted.values()].sort((a, b) => a.visitDay - b.visitDay) }) }
}

export function drawGardenEggs<T>(animals: readonly T[], random = Math.random) {
  const pool = [...animals]
  return Array.from({ length: Math.min(3, pool.length) }, () => pool.splice(Math.floor(random() * pool.length), 1)[0])
}

export function getRubProgress(progress: number, previous: number, now: number, activeUntil: number) {
  return Math.min(HATCH_TIME_MS, progress + Math.max(0, Math.min(now, activeUntil) - previous))
}
