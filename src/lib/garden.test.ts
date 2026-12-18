import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { GARDEN_ANIMALS } from './animals.ts'
import { drawGardenEggs, GARDEN_DAY_MS, GARDEN_SPECIES, getGardenGrowth, getRubProgress, HATCH_TIME_MS } from './garden.ts'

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
