export type GardenPet = { animalId: number; hatchedAt: number }
export type AdoptedPet = GardenPet & { visitDay: number }
export type PetGarden = GardenPet & { kind: 'pet'; adopted?: AdoptedPet[] }

export type GardenState =
  | { kind: 'egg'; animalId: number }
  | PetGarden

export const HATCH_TIME_MS = 5_000
export const GARDEN_DAY_MS = 86_400_000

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
  const side = visitDay % 2 === 0 ? 'left' as const : 'right' as const
  return { animalId, hatchedAt, visitDay, side }
}

export function adoptGardenVisitor(garden: PetGarden, visitDay: number, now: number): PetGarden | undefined {
  const visitor = getGardenVisitor(garden, now)
  if (!visitor || visitor.visitDay !== visitDay) return undefined

  const { animalId, hatchedAt } = visitor
  return {
    ...garden,
    adopted: [...(garden.adopted ?? []), { animalId, visitDay, hatchedAt }],
  }
}

export function mergeGardenAdoptions(local: PetGarden, remote: PetGarden): PetGarden {
  const adopted = new Map<number, AdoptedPet>()
  for (const pet of [...(local.adopted ?? []), ...(remote.adopted ?? [])]) {
    const previous = adopted.get(pet.visitDay)
    if (!previous || pet.hatchedAt < previous.hatchedAt ||
      (pet.hatchedAt === previous.hatchedAt && pet.animalId < previous.animalId)) {
      adopted.set(pet.visitDay, pet)
    }
  }
  return { ...local, adopted: [...adopted.values()].sort((a, b) => a.visitDay - b.visitDay) }
}

export function drawGardenEggs<T>(animals: readonly T[], random = Math.random) {
  const pool = [...animals]
  return Array.from({ length: Math.min(3, pool.length) }, () => pool.splice(Math.floor(random() * pool.length), 1)[0])
}

export function getRubProgress(progress: number, previous: number, now: number, activeUntil: number) {
  return Math.min(HATCH_TIME_MS, progress + Math.max(0, Math.min(now, activeUntil) - previous))
}
