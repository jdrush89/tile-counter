import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { ANIMAL_OPTIONS, DAILY_ANIMALS, GARDEN_ANIMALS } from './animals.ts'
import { getGardenNoise } from './garden-activity.ts'
import { GARDEN_EGG_DESIGNS } from './garden-eggs.ts'
import { GARDEN_BASE_AFFINITIES } from './garden-stats.ts'
import { adoptGardenVisitor, careForGardenPets, drawGardenEggs, GARDEN_DAY_MS, GARDEN_SPECIES, generateGardenName, getGardenCare, getGardenGender, getGardenGrowth, getGardenResidents, getGardenVisitor, getNamedGardenAdoptions, getRubProgress, HATCH_TIME_MS, mergeGardenAdoptions, releaseGardenPet, validateGardenName, type PetGarden } from './garden.ts'

test('starter draw offers three distinct labeled species without changing the catalog', () => {
  const firstThree = GARDEN_ANIMALS.slice(0, 3)
  assert.deepEqual(drawGardenEggs(GARDEN_ANIMALS, () => 0), firstThree)
  assert.equal(new Set(drawGardenEggs(GARDEN_ANIMALS, () => 0.6).map(animal => animal.id)).size, 3)
  assert.equal(GARDEN_ANIMALS.length, GARDEN_SPECIES.length)
  assert.equal(GARDEN_ANIMALS.every(({ id }) => Boolean(GARDEN_SPECIES[id])), true)
})

test('Platypus is available in the animal pickers and has a garden species profile', () => {
  const platypus = GARDEN_ANIMALS.find(animal => animal.name === 'Platypus')
  assert.deepEqual(platypus, { id: 31, name: 'Platypus', unlockAt: 0 })
  assert.ok(ANIMAL_OPTIONS.some(animal => animal.id === platypus.id))
  assert.ok(DAILY_ANIMALS.some(animal => animal.id === platypus.id))
  assert.ok(GARDEN_SPECIES[platypus.id])
})

test('every garden species has an egg design, ability profile, and noise', () => {
  assert.equal(GARDEN_EGG_DESIGNS.length, GARDEN_ANIMALS.length)
  assert.equal(GARDEN_BASE_AFFINITIES.length, GARDEN_ANIMALS.length)
  assert.ok(GARDEN_ANIMALS.every(({ id }) => getGardenNoise(id)))
})

test('species added after Platypus join the tile pickers and Garden but not the daily roster', () => {
  const added = GARDEN_ANIMALS.filter(animal => animal.id >= 32)
  assert.deepEqual(added.map(animal => animal.name), ['Fox', 'Frog', 'Penguin', 'Owl', 'Bat', 'Butterfly', 'Bee', 'Turtle', 'Octopus', 'Crab', 'Elephant', 'Giraffe', 'Lion', 'Bear', 'Pig', 'Cow', 'Sloth', 'Hedgehog', 'Raccoon', 'Phoenix', 'Axolotl', 'Tardigrade', 'Kangaroo', 'Koala', 'Panda', 'Zebra', 'Hippo', 'Monkey', 'Duck', 'Flamingo', 'Parrot', 'Peacock', 'Seal', 'Dolphin', 'Jellyfish', 'Ladybug', 'Spider', 'Sheep', 'Llama', 'Tiger', 'Wolf', 'Narwhal'])
  assert.ok(added.every(({ id }) => ANIMAL_OPTIONS.some(option => option.id === id)))
  assert.ok(added.every(({ id }) => !DAILY_ANIMALS.some(animal => animal.id === id)))
})

test('a pet ages while away and reaches each stage at its own exact threshold', () => {
  const hatchedAt = 1_000_000
  const pet = { kind: 'pet' as const, animalId: 14, hatchedAt }
  const [adultWidth, juvenileDays, adultDays] = GARDEN_SPECIES[14]
  const juvenileAt = hatchedAt + juvenileDays * GARDEN_DAY_MS
  const adultAt = hatchedAt + adultDays * GARDEN_DAY_MS
  assert.equal(getGardenGrowth(pet, juvenileAt - 1).stage, 'Baby')
  assert.equal(getGardenGrowth(pet, juvenileAt).stage, 'Juvenile')
  assert.equal(getGardenGrowth(pet, adultAt - 1).nextStageAt, adultAt)
  assert.deepEqual(getGardenGrowth(pet, adultAt), { stage: 'Adult', width: adultWidth, nextStageAt: undefined })
  const dog = getGardenGrowth({ ...pet, animalId: 0 }, adultAt)
  assert.ok(adultWidth > dog.width * 2)
})

test('only active rubbing time accumulates and five seconds caps hatch progress', () => {
  let warm = getRubProgress(0, 100, 1400, 1500)
  assert.equal(warm, 1300)
  warm = getRubProgress(warm, 1400, 5000, 1500)
  assert.equal(warm, 1400)
  assert.equal(getRubProgress(warm, 5000, 8000, 1500), warm)
  assert.equal(getRubProgress(warm, 8000, 11600, 12000), HATCH_TIME_MS)
  assert.equal(getRubProgress(HATCH_TIME_MS, 11600, 12000, 12000), HATCH_TIME_MS)
})

test('a wild visitor stays the same for the day and can be adopted once', () => {
  const midnight = Date.UTC(2026, 11, 18)
  const starter: PetGarden = { kind: 'pet', animalId: 14, hatchedAt: midnight - GARDEN_DAY_MS }
  const visitor = getGardenVisitor(starter, midnight)
  assert.ok(visitor)
  const later = midnight + GARDEN_DAY_MS - 1
  assert.deepEqual(getGardenVisitor(starter, later), { ...visitor, hatchedAt: visitor.hatchedAt + later - midnight })

  const garden = adoptGardenVisitor(starter, visitor.visitDay, later)
  assert.ok(garden?.adopted)
  assert.equal(garden.hatchedAt, starter.hatchedAt)
  assert.equal(garden.adopted[0].animalId, visitor.animalId)
  assert.equal(garden.adopted[0].name, visitor.name)
  assert.equal(garden.adopted[0].gender, visitor.gender)
  assert.ok(['female', 'male'].includes(visitor.gender))
  assert.equal(getGardenGrowth(garden.adopted[0], later).stage, 'Juvenile')
  assert.deepEqual(getGardenCare(garden.adopted[0], later), { happiness: 100, hunger: 100 })
  assert.equal(adoptGardenVisitor(garden, visitor.visitDay, later), undefined)

  const tomorrow = getGardenVisitor(garden, midnight + GARDEN_DAY_MS)
  assert.ok(tomorrow)
  assert.equal(adoptGardenVisitor(garden, visitor.visitDay, midnight + GARDEN_DAY_MS), undefined)
  assert.equal(adoptGardenVisitor(garden, tomorrow.visitDay, midnight + GARDEN_DAY_MS)?.adopted?.length, 2)
  assert.notEqual(tomorrow.name, visitor.name)
})

test('care drains over real days and each interaction refills only its meter on the selected pet', () => {
  const hatchedAt = 1_000
  const garden: PetGarden = { kind: 'pet', animalId: 0, hatchedAt, adopted: [{ animalId: 1, hatchedAt, visitDay: 3 }] }
  const weekLater = hatchedAt + 7 * GARDEN_DAY_MS
  assert.deepEqual(getGardenCare(garden, weekLater), { happiness: 50, hunger: 0 })
  const rubbed = careForGardenPets(garden, ['starter'], 'lastRubbedAt', weekLater)
  assert.equal(rubbed?.kind, 'pet')
  assert.deepEqual(getGardenCare(rubbed, weekLater), { happiness: 100, hunger: 0 })
  const fed = careForGardenPets(rubbed, ['3'], 'lastFedAt', weekLater)
  assert.equal(fed?.kind, 'pet')
  const adoptee = fed.adopted?.[0]
  assert.ok(adoptee)
  assert.deepEqual(getGardenCare(adoptee, weekLater), { happiness: 50, hunger: 100 })
  assert.deepEqual(getGardenCare(fed, weekLater), { happiness: 100, hunger: 0 })
  assert.deepEqual(getGardenCare(fed, weekLater + 15 * GARDEN_DAY_MS), { happiness: 0, hunger: 0 })
})

test('hunger stays full until the first whole-percent drop is visible', () => {
  const lastFedAt = GARDEN_DAY_MS
  const pet = { animalId: 0, hatchedAt: 0, lastFedAt }
  const halfPercent = 7 * GARDEN_DAY_MS / 200
  assert.equal(getGardenCare(pet, lastFedAt + halfPercent).hunger, 100)
  assert.equal(getGardenCare(pet, lastFedAt + halfPercent + 1).hunger, 99)
})

test('merging the same Garden preserves each newest care timestamp independently', () => {
  const local: PetGarden = { kind: 'pet', animalId: 0, hatchedAt: 1_000, lastRubbedAt: 3_000, lastFedAt: 2_000,
    adopted: [{ visitDay: 3, animalId: 1, hatchedAt: 900, lastFedAt: 3_000 }] }
  const remote: PetGarden = { ...local, lastRubbedAt: 2_000, lastFedAt: 4_000,
    adopted: [{ visitDay: 3, animalId: 1, hatchedAt: 800, lastRubbedAt: 4_000 }] }
  const merged = mergeGardenAdoptions(local, remote)
  assert.equal(merged.lastRubbedAt, 3_000)
  assert.equal(merged.lastFedAt, 4_000)
  assert.equal(merged.adopted?.[0].lastRubbedAt, 4_000)
  assert.equal(merged.adopted?.[0].lastFedAt, 3_000)
})

test('garden genders stay saved and legacy pets get a stable fallback', () => {
  const pet = { animalId: 7, hatchedAt: 123_456 }
  assert.equal(getGardenGender({ ...pet, gender: 'female' }), 'female')
  assert.equal(getGardenGender(pet), getGardenGender(pet))
  assert.ok(['female', 'male'].includes(getGardenGender(pet)))
})

test('generated names stay distinct even with repeated random picks and an exhausted pool', () => {
  const names = ['  dORT ']
  for (let i = 0; i < 1_300; i++) names.push(generateGardenName(names, () => 0))
  assert.equal(new Set(names.map(name => name.trim().toLowerCase())).size, names.length)
  assert.ok(names.includes('Higglesby'))
  assert.ok(names.includes('Squirtsy'))
  assert.ok(names.includes('Dort 2'))
})

test('older adoptees get stable names without taking existing names', () => {
  const garden: PetGarden = {
    kind: 'pet', animalId: 0, hatchedAt: 500, name: 'Squirtsy',
    adopted: [{ animalId: 1, hatchedAt: 900, visitDay: 30 }, { animalId: 2, hatchedAt: 1000, visitDay: 31, name: 'Dort' }],
  }
  const pets = getNamedGardenAdoptions(garden)
  assert.deepEqual(getNamedGardenAdoptions(garden), pets)
  assert.equal(pets[1].name, 'Dort')
  assert.equal(new Set([garden.name, ...pets.map(pet => pet.name)]).size, 3)
  assert.match(validateGardenName(' dort ', pets) ?? '', /already/)
  assert.match(validateGardenName('  ', pets) ?? '', /Enter/)
  assert.equal(validateGardenName('Higglesby', pets), undefined)
})

test('released animals leave the Garden, but the last animal stays', () => {
  const garden: PetGarden = {
    kind: 'pet', animalId: 0, hatchedAt: 0, name: 'Pip',
    adopted: [{ animalId: 1, hatchedAt: 0, name: 'Moss', visitDay: 5 }],
  }
  const withoutMoss = releaseGardenPet(garden, '5', 10) as PetGarden
  assert.deepEqual(getGardenResidents(withoutMoss).map(({ id }) => id), ['starter'])
  assert.equal(releaseGardenPet(withoutMoss, 'starter', 20), withoutMoss)

  const withoutPip = releaseGardenPet(garden, 'starter', 10) as PetGarden
  assert.deepEqual(getGardenResidents(withoutPip).map(({ pet }) => pet.name), ['Moss'])
  assert.equal(releaseGardenPet(withoutPip, '5', 20), withoutPip)
})

test('a release on one device survives a sync with a copy that still has the animal', () => {
  const garden: PetGarden = {
    kind: 'pet', animalId: 0, hatchedAt: 0, name: 'Pip',
    adopted: [{ animalId: 1, hatchedAt: 0, name: 'Moss', visitDay: 5 }, { animalId: 2, hatchedAt: 0, name: 'Fern', visitDay: 6 }],
  }
  const released = releaseGardenPet(garden, '5', 10) as PetGarden
  for (const merged of [mergeGardenAdoptions(released, garden), mergeGardenAdoptions(garden, released)]) {
    assert.deepEqual(getGardenResidents(merged).map(({ pet }) => pet.name), ['Pip', 'Fern'])
  }

  // Releasing different animals on each device can't empty the Garden.
  const twoLeft = releaseGardenPet(garden, '6', 5) as PetGarden
  const pipOnly = releaseGardenPet(twoLeft, '5', 10) as PetGarden
  const mossOnly = releaseGardenPet(twoLeft, 'starter', 20) as PetGarden
  assert.deepEqual(getGardenResidents(mergeGardenAdoptions(pipOnly, mossOnly)).map(({ pet }) => pet.name), ['Pip'])
})

test('an earlier day\'s visitor can be brought back to the gate and let in', () => {
  const starter: PetGarden = { kind: 'pet', animalId: 0, hatchedAt: 19_000 * GARDEN_DAY_MS }
  const now = 20_000 * GARDEN_DAY_MS + 5_000
  assert.equal(getGardenVisitor(starter, now, 19_999)?.visitDay, 19_999)
  assert.equal(adoptGardenVisitor(starter, 19_999, now), undefined)
  const garden = adoptGardenVisitor(starter, 19_999, now, 19_999)
  assert.equal(garden?.adopted?.[0].visitDay, 19_999)
  assert.equal(getGardenVisitor(garden!, now, 19_999), undefined)
})

test('any species can visit the gate, species already in the Garden rarely do, and the visitor stays put all day', () => {
  const hatchedAt = 19_000 * GARDEN_DAY_MS
  const visits = (garden: PetGarden) => {
    const counts = new Map<number, number>()
    for (let day = 20_000; day < 24_000; day++) {
      const { animalId } = getGardenVisitor(garden, day * GARDEN_DAY_MS)!
      counts.set(animalId, (counts.get(animalId) ?? 0) + 1)
    }
    return counts
  }
  const withDogAndSheep = visits({ kind: 'pet', animalId: 0, hatchedAt, adopted: [{ animalId: 69, hatchedAt, visitDay: 19_500 }] })
  const withDragon = visits({ kind: 'pet', animalId: 8, hatchedAt })
  for (const animalId of [0, 69]) assert.ok((withDogAndSheep.get(animalId) ?? 0) * 4 < withDragon.get(animalId)!)
  assert.equal(withDogAndSheep.size, GARDEN_SPECIES.length)

  const garden: PetGarden = { kind: 'pet', animalId: 0, hatchedAt, adopted: [{ animalId: 69, hatchedAt, visitDay: 19_500 }] }
  const now = 20_000 * GARDEN_DAY_MS + 5_000
  const released = releaseGardenPet(garden, '19500', now) as PetGarden
  assert.equal(getGardenVisitor(released, now + 1_000)?.animalId, getGardenVisitor(garden, now)?.animalId)
})
