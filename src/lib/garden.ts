export type GardenState =
  | { kind: 'egg'; animalId: number }
  | { kind: 'pet'; animalId: number; hatchedAt: number }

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

export function getGardenGrowth(pet: Extract<GardenState, { kind: 'pet' }>, now: number) {
  const [adultWidth, juvenileDays, adultDays] = GARDEN_SPECIES[pet.animalId]
  const age = Math.max(0, now - pet.hatchedAt)
  const stage = age >= adultDays * GARDEN_DAY_MS ? 'Adult' : age >= juvenileDays * GARDEN_DAY_MS ? 'Juvenile' : 'Baby'
  return {
    stage,
    width: Math.round(adultWidth * (stage === 'Baby' ? 0.53 : stage === 'Juvenile' ? 0.76 : 1)),
    nextStageAt: stage === 'Adult' ? undefined : pet.hatchedAt + (stage === 'Baby' ? juvenileDays : adultDays) * GARDEN_DAY_MS,
  }
}

export function drawGardenEggs<T>(animals: readonly T[], random = Math.random) {
  const pool = [...animals]
  return Array.from({ length: Math.min(3, pool.length) }, () => pool.splice(Math.floor(random() * pool.length), 1)[0])
}

export function getRubProgress(progress: number, previous: number, now: number, activeUntil: number) {
  return Math.min(HATCH_TIME_MS, progress + Math.max(0, Math.min(now, activeUntil) - previous))
}
