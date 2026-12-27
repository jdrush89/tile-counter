export const GARDEN_STAT_KEYS = [
  'power', 'resilience', 'stamina', 'senses', 'intellect', 'charm', 'landSpeed', 'seaSpeed', 'verticalSpeed',
] as const

type Stat = typeof GARDEN_STAT_KEYS[number]
export type GardenStats = Record<Stat, { affinity: number; current: number }>
type Profile = readonly [number, number, number, number, number, number, number, number, number]

// Sprite ID order; columns follow GARDEN_STAT_KEYS. Most species cap at 90;
// 95 is reserved for a few signature abilities.
export const GARDEN_BASE_AFFINITIES = [
  [52, 62, 80, 90, 69, 84, 78, 42, 24], // Dog
  [33, 49, 53, 89, 72, 81, 80, 8, 90], // Cat
  [17, 19, 53, 80, 38, 95, 88, 8, 36], // Bunny
  [13, 30, 65, 87, 57, 82, 25, 7, 90], // Bird
  [43, 61, 52, 84, 44, 28, 54, 45, 59], // Snake
  [65, 61, 86, 74, 40, 63, 95, 8, 12], // Ostrich
  [95, 90, 79, 63, 85, 63, 62, 5, 76], // Gorilla
  [82, 71, 66, 90, 70, 53, 90, 38, 90], // Panther
  [90, 90, 87, 86, 82, 55, 62, 27, 95], // Dragon
  [86, 75, 82, 90, 75, 76, 80, 10, 90], // Griffin
  [90, 90, 90, 90, 95, 19, 35, 90, 62], // Cthulhu
  [12, 21, 47, 28, 35, 90, 47, 12, 15], // Banana
  [22, 38, 74, 84, 62, 84, 72, 16, 90], // Squirrel
  [90, 86, 83, 78, 65, 43, 71, 26, 64], // Sasquatch
  [90, 90, 82, 84, 79, 50, 64, 48, 62], // Lizard King
  [58, 90, 90, 42, 10, 18, 19, 6, 12], // Zombie
  [95, 90, 76, 89, 48, 30, 80, 23, 8], // T-Rex
  [88, 90, 70, 83, 56, 35, 55, 87, 12], // Alligator
  [32, 73, 65, 89, 46, 37, 1, 90, 1], // Anglerfish
  [84, 81, 88, 90, 60, 33, 1, 95, 1], // Shark
  [95, 90, 90, 90, 87, 72, 1, 85, 1], // Whale
  [21, 35, 67, 87, 76, 90, 73, 24, 81], // Mouse
  [6, 77, 68, 51, 22, 71, 2, 5, 46], // Snail
  [9, 88, 82, 25, 19, 54, 16, 19, 23], // Germ
  [14, 33, 39, 38, 29, 82, 35, 8, 11], // Beer
  [88, 90, 84, 74, 67, 69, 25, 88, 8], // Walrus
  [10, 69, 45, 57, 35, 74, 1, 36, 1], // Blobfish
  [15, 86, 55, 37, 48, 71, 53, 8, 24], // Dice
  [78, 71, 86, 76, 81, 95, 90, 36, 67], // Unicorn
  [57, 70, 73, 90, 54, 73, 46, 29, 68], // Anteater
  [8, 42, 63, 64, 20, 83, 15, 2, 69], // Caterpillar
  [42, 74, 75, 85, 61, 78, 38, 88, 24], // Platypus
  [42, 55, 78, 90, 85, 80, 84, 22, 40], // Fox
  [18, 45, 55, 70, 40, 72, 60, 82, 78], // Frog
  [35, 70, 75, 72, 55, 86, 30, 90, 10], // Penguin
  [38, 45, 62, 95, 88, 74, 20, 5, 88], // Owl
  [20, 38, 70, 90, 60, 55, 15, 3, 86], // Bat
  [3, 12, 45, 60, 25, 95, 6, 2, 72], // Butterfly
  [12, 30, 80, 78, 66, 60, 10, 2, 82], // Bee
  [40, 95, 88, 52, 70, 62, 6, 72, 4], // Turtle
  [55, 50, 62, 84, 95, 48, 18, 82, 45], // Octopus
  [48, 85, 60, 58, 30, 55, 52, 50, 40], // Crab
  [95, 90, 80, 78, 90, 76, 52, 45, 3], // Elephant
  [70, 68, 74, 88, 50, 80, 72, 12, 30], // Giraffe
  [90, 75, 62, 82, 60, 84, 86, 15, 28], // Lion
  [90, 88, 80, 86, 64, 70, 70, 58, 62], // Bear
  [48, 70, 58, 90, 84, 78, 50, 40, 6], // Pig
  [72, 82, 76, 55, 38, 80, 42, 22, 4], // Cow
  [45, 70, 30, 40, 42, 88, 2, 48, 64], // Sloth
  [18, 90, 50, 82, 46, 86, 54, 18, 10], // Hedgehog
  [36, 60, 70, 88, 90, 74, 62, 46, 76], // Raccoon
  [70, 95, 82, 86, 80, 90, 40, 5, 95], // Phoenix
  [22, 95, 55, 70, 48, 90, 28, 86, 8], // Axolotl
  [30, 95, 90, 38, 20, 84, 10, 44, 26], // Tardigrade
  [72, 66, 84, 70, 48, 74, 86, 20, 90], // Kangaroo
  [24, 52, 30, 62, 40, 90, 18, 12, 74], // Koala
  [74, 82, 52, 60, 54, 95, 34, 40, 48], // Panda
  [58, 66, 86, 82, 42, 68, 90, 30, 34], // Zebra
  [90, 88, 66, 58, 40, 62, 46, 84, 6], // Hippo
  [46, 50, 72, 80, 88, 82, 70, 24, 90], // Monkey
  [16, 52, 64, 66, 46, 80, 40, 82, 68], // Duck
  [26, 50, 70, 72, 44, 90, 46, 58, 60], // Flamingo
  [18, 40, 62, 78, 90, 86, 20, 6, 86], // Parrot
  [30, 48, 56, 70, 50, 95, 44, 8, 44], // Peacock
  [48, 70, 70, 80, 72, 84, 18, 90, 10], // Seal
  [56, 66, 84, 88, 95, 86, 2, 90, 20], // Dolphin
  [8, 30, 40, 36, 6, 70, 2, 64, 22], // Jellyfish
  [10, 62, 50, 54, 24, 88, 22, 4, 70], // Ladybug
  [26, 44, 62, 88, 70, 30, 60, 4, 90], // Spider
  [40, 66, 60, 56, 36, 86, 54, 12, 30], // Sheep
  [56, 72, 86, 72, 52, 82, 66, 10, 64], // Llama
  [90, 76, 70, 86, 62, 80, 88, 56, 52], // Tiger
  [72, 70, 90, 90, 74, 62, 86, 30, 34], // Wolf
  [64, 74, 80, 82, 66, 88, 2, 90, 14], // Narwhal
] as const satisfies readonly Profile[]

export function assignGardenStats(animalId: number, identity: string, allowPerks = true): GardenStats {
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
    const perkBonus = allowPerks && roll % 5 === 0 ? 5 + ((roll >>> 8) % 16) : 0
    stats[key] = {
      affinity: Math.min(100, base + perkBonus),
      current: Math.max(1, Math.round(base / 5)),
    }
    return stats
  }, {} as GardenStats)
}
