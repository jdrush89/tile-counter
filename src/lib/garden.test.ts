import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { GARDEN_ANIMALS } from './animals.ts'
import { adoptGardenVisitor, drawGardenEggs, GARDEN_DAY_MS, GARDEN_SPECIES, getGardenGrowth, getGardenVisitor, getRubProgress, HATCH_TIME_MS, type PetGarden } from './garden.ts'

test('starter draw offers three distinct labeled species without changing the catalog', () => {
  const firstThree = GARDEN_ANIMALS.slice(0, 3)
  assert.deepEqual(drawGardenEggs(GARDEN_ANIMALS, () => 0), firstThree)
  assert.equal(new Set(drawGardenEggs(GARDEN_ANIMALS, () => 0.6).map(animal => animal.id)).size, 3)
  assert.equal(GARDEN_ANIMALS.length, GARDEN_SPECIES.length)
  assert.equal(GARDEN_ANIMALS.every(({ id }) => Boolean(GARDEN_SPECIES[id])), true)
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

test('a wild visitor stays at the same gate for the day and can be adopted once', () => {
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
  assert.equal(getGardenGrowth(garden.adopted[0], later).stage, 'Juvenile')
  assert.equal(adoptGardenVisitor(garden, visitor.visitDay, later), undefined)

  const tomorrow = getGardenVisitor(garden, midnight + GARDEN_DAY_MS)
  assert.ok(tomorrow)
  assert.notEqual(tomorrow.side, visitor.side)
  assert.equal(adoptGardenVisitor(garden, visitor.visitDay, midnight + GARDEN_DAY_MS), undefined)
  assert.equal(adoptGardenVisitor(garden, tomorrow.visitDay, midnight + GARDEN_DAY_MS)?.adopted?.length, 2)
})
