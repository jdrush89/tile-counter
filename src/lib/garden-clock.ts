import type { GardenActivity } from './garden-activity.ts'

// All other species are diurnal, including the fantasy creatures not listed here.
const NOCTURNAL = new Set([1, 4, 7, 8, 10, 13, 15, 17, 18, 19, 21, 22, 29, 32, 35, 36, 40, 48, 49, 50, 52, 55, 58, 68, 72])

export function getGardenTime(at: number) {
  const hour = new Date(at).getHours()
  return hour === 6 ? 'dawn' : hour === 17 ? 'dusk' : hour > 6 && hour < 17 ? 'day' : 'night'
}

export function isGardenNocturnal(animalId: number) {
  return NOCTURNAL.has(animalId)
}

export function isGardenBedtime(animalId: number, time: ReturnType<typeof getGardenTime>) {
  return isGardenNocturnal(animalId) ? time !== 'night' : time === 'night'
}

export function setGardenSleep(pet: GardenActivity, sleeping: boolean): GardenActivity {
  if (sleeping === (pet.action === 'sleep')) return pet
  return { ...pet, action: sleeping ? 'sleep' : 'look', elapsed: 0, duration: 1.4, partner: undefined, foodId: undefined }
}
