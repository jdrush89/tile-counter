const BASE_ANIMALS = [
  { id: 0, name: 'Dog', unlockAt: 0 },
  { id: 1, name: 'Cat', unlockAt: 0 },
  { id: 2, name: 'Bunny', unlockAt: 0 },
  { id: 3, name: 'Bird', unlockAt: 0 },
  { id: 11, name: 'Banana', unlockAt: 0 },
  { id: 12, name: 'Squirrel', unlockAt: 0 },
  { id: 22, name: 'Snail', unlockAt: 0 },
  { id: 23, name: 'Germ', unlockAt: 0 },
  { id: 24, name: 'Beer', unlockAt: 0 },
  { id: 25, name: 'Walrus', unlockAt: 0 },
  { id: 26, name: 'Blobfish', unlockAt: 0 },
  { id: 31, name: 'Platypus', unlockAt: 0 },
]

export const UNLOCKABLE_ANIMALS = [
  { id: 17, name: 'Alligator', unlockAt: 10 },
  { id: 4, name: 'Snake', unlockAt: 20 },
  { id: 5, name: 'Ostrich', unlockAt: 40 },
  { id: 6, name: 'Gorilla', unlockAt: 60 },
  { id: 7, name: 'Panther', unlockAt: 80 },
  { id: 8, name: 'Dragon', unlockAt: 100 },
]

const FREE_ANIMALS = [
  { id: 9, name: 'Griffin', unlockAt: 0 },
  { id: 10, name: 'Cthulhu', unlockAt: 0 },
  { id: 13, name: 'Sasquatch', unlockAt: 0 },
  { id: 14, name: 'Lizard King', unlockAt: 0 },
  { id: 15, name: 'Zombie', unlockAt: 0 },
  { id: 16, name: 'T-Rex', unlockAt: 0 },
  { id: 18, name: 'Anglerfish', unlockAt: 0 },
  { id: 19, name: 'Shark', unlockAt: 0 },
  { id: 20, name: 'Whale', unlockAt: 0 },
  { id: 21, name: 'Mouse', unlockAt: 0 },
  { id: 27, name: 'Dice', unlockAt: 0 },
]

// Keep the daily roster stable so the same date generates the same rounds.
export const DAILY_ANIMALS = [...BASE_ANIMALS, ...UNLOCKABLE_ANIMALS, ...FREE_ANIMALS]
export const NO_ANIMAL = -1
export const GARDEN_ANIMALS = [
  ...BASE_ANIMALS,
  ...FREE_ANIMALS,
  { id: 28, name: 'Unicorn', unlockAt: 0 },
  { id: 29, name: 'Anteater', unlockAt: 0 },
  { id: 30, name: 'Caterpillar', unlockAt: 0 },
  { id: 32, name: 'Fox', unlockAt: 0 },
  { id: 33, name: 'Frog', unlockAt: 0 },
  { id: 34, name: 'Penguin', unlockAt: 0 },
  { id: 35, name: 'Owl', unlockAt: 0 },
  { id: 36, name: 'Bat', unlockAt: 0 },
  { id: 37, name: 'Butterfly', unlockAt: 0 },
  { id: 38, name: 'Bee', unlockAt: 0 },
  { id: 39, name: 'Turtle', unlockAt: 0 },
  { id: 40, name: 'Octopus', unlockAt: 0 },
  { id: 41, name: 'Crab', unlockAt: 0 },
  { id: 42, name: 'Elephant', unlockAt: 0 },
  { id: 43, name: 'Giraffe', unlockAt: 0 },
  { id: 44, name: 'Lion', unlockAt: 0 },
  { id: 45, name: 'Bear', unlockAt: 0 },
  { id: 46, name: 'Pig', unlockAt: 0 },
  { id: 47, name: 'Cow', unlockAt: 0 },
  { id: 48, name: 'Sloth', unlockAt: 0 },
  { id: 49, name: 'Hedgehog', unlockAt: 0 },
  { id: 50, name: 'Raccoon', unlockAt: 0 },
  { id: 51, name: 'Phoenix', unlockAt: 0 },
  { id: 52, name: 'Axolotl', unlockAt: 0 },
  { id: 53, name: 'Tardigrade', unlockAt: 0 },
  ...UNLOCKABLE_ANIMALS,
]
export const ANIMAL_OPTIONS = [{ id: NO_ANIMAL, name: 'No animal', unlockAt: 0 }, ...GARDEN_ANIMALS]
