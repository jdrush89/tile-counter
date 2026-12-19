export const GARDEN_STAT_KEYS = [
  'power', 'resilience', 'stamina', 'senses', 'intellect', 'charm', 'landSpeed', 'seaSpeed', 'verticalSpeed',
] as const

type Stat = typeof GARDEN_STAT_KEYS[number]
export type GardenStats = Record<Stat, { affinity: number; current: number }>
type Profile = readonly [number, number, number, number, number, number, number, number, number]

// Sprite ID order; columns follow GARDEN_STAT_KEYS.
export const GARDEN_BASE_AFFINITIES = [
  [52, 62, 80, 90, 69, 84, 78, 42, 24], // Dog
  [33, 49, 53, 89, 72, 81, 80, 8, 92], // Cat
  [17, 19, 53, 80, 38, 95, 88, 8, 36], // Bunny
  [13, 30, 65, 87, 57, 82, 25, 7, 91], // Bird
  [43, 61, 52, 84, 44, 28, 54, 45, 59], // Snake
  [65, 61, 86, 74, 40, 63, 97, 8, 12], // Ostrich
  [96, 93, 79, 63, 85, 63, 62, 5, 76], // Gorilla
  [82, 71, 66, 94, 70, 53, 93, 38, 94], // Panther
  [96, 91, 87, 86, 82, 55, 62, 27, 98], // Dragon
  [86, 75, 82, 97, 75, 76, 80, 10, 96], // Griffin
  [98, 97, 91, 92, 98, 19, 35, 91, 62], // Cthulhu
  [12, 21, 47, 28, 35, 90, 47, 12, 15], // Banana
  [22, 38, 74, 84, 62, 84, 72, 16, 97], // Squirrel
  [93, 86, 83, 78, 65, 43, 71, 26, 64], // Sasquatch
  [98, 95, 82, 84, 79, 50, 64, 48, 62], // Lizard King
  [58, 90, 94, 42, 10, 18, 19, 6, 12], // Zombie
  [99, 90, 76, 89, 48, 30, 80, 23, 8], // T-Rex
  [88, 92, 70, 83, 56, 35, 55, 87, 12], // Alligator
  [32, 73, 65, 89, 46, 37, 1, 92, 1], // Anglerfish
  [84, 81, 88, 98, 60, 33, 1, 98, 1], // Shark
  [99, 96, 98, 93, 87, 72, 1, 85, 1], // Whale
  [21, 35, 67, 87, 76, 91, 73, 24, 81], // Mouse Pat
  [6, 77, 68, 51, 22, 71, 2, 5, 46], // Snail
  [9, 88, 82, 25, 19, 54, 16, 19, 23], // Germ
  [14, 33, 39, 38, 29, 82, 35, 8, 11], // Beer
  [88, 94, 84, 74, 67, 69, 25, 88, 8], // Walrus
  [10, 69, 45, 57, 35, 74, 1, 36, 1], // Blobfish
  [15, 86, 55, 37, 48, 71, 53, 8, 24], // Dice
  [78, 71, 86, 76, 81, 98, 96, 36, 67], // Unicorn
  [57, 70, 73, 96, 54, 73, 46, 29, 68], // Anteater
] as const satisfies readonly Profile[]

export function assignGardenStats(animalId: number, identity: string): GardenStats {
  const profile: Profile = GARDEN_BASE_AFFINITIES[animalId]
  // Keep the roll stable for legacy saves and for visitors seen on multiple devices.
  return GARDEN_STAT_KEYS.reduce((stats, key, index) => {
    let hash = 0x811c9dc5
    for (const char of `${identity}:${animalId}:${key}`) hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193)
    hash ^= hash >>> 16
    hash = Math.imul(hash, 0x85ebca6b)
    hash ^= hash >>> 13
    const roll = hash >>> 0
    const base = profile[index]
    stats[key] = {
      affinity: Math.min(100, base + (roll % 5 === 0 ? 5 + ((roll >>> 8) % 16) : 0)),
      current: Math.max(1, Math.round(base / 5)),
    }
    return stats
  }, {} as GardenStats)
}
