import assert from 'node:assert/strict'
import { test } from 'node:test'
import { GARDEN_ANIMALS } from './animals.ts'
import { adoptGardenVisitor, getGardenPetStats, getGardenVisitor, hatchGardenPet, mergeGardenAdoptions, type PetGarden } from './garden.ts'
import { assignGardenStats, GARDEN_BASE_AFFINITIES, GARDEN_STAT_KEYS, type GardenStats } from './garden-stats.ts'

test('only affinity perks can reach 100, and most species have no baseline above 90', () => {
  const speciesMax = GARDEN_ANIMALS.map(({ id }) => Math.max(...GARDEN_BASE_AFFINITIES[id]))
  assert.ok(speciesMax.every(max => max <= 95))
  assert.ok(speciesMax.filter(max => max <= 90).length > speciesMax.length / 2)

  const charm = Array.from({ length: 20 }, (_, i) => assignGardenStats(2, `fixture:${i}`).charm.affinity)
  assert.ok(charm.includes(95), 'a bunny without a charm perk stays at its baseline')
  assert.ok(charm.includes(100), 'a bunny with a charm perk can reach 100')
})

test('all species have complete, bounded scores and affinities that can only be boosted', () => {
  let boosted = 0
  for (const { id } of GARDEN_ANIMALS) {
    const baseline = GARDEN_BASE_AFFINITIES[id]
    for (let individual = 0; individual < 20; individual++) {
      const stats = assignGardenStats(id, `fixture:${individual}`)
      assert.deepEqual(Object.keys(stats), [...GARDEN_STAT_KEYS])
      GARDEN_STAT_KEYS.forEach((key, index) => {
        const { affinity, current } = stats[key]
        assert.ok(Number.isInteger(affinity) && affinity >= baseline[index] && affinity <= 100)
        assert.ok(Number.isInteger(current) && current >= 1)
        assert.equal(current, assignGardenStats(id, 'another individual')[key].current)
        if (affinity > baseline[index]) boosted++
      })
    }
  }
  assert.ok(boosted > 0 && boosted < GARDEN_ANIMALS.length * 20 * GARDEN_STAT_KEYS.length)
  const gorilla = assignGardenStats(6, 'gorilla')
  const bunny = assignGardenStats(2, 'bunny')
  const anglerfish = assignGardenStats(18, 'anglerfish')
  assert.ok(gorilla.power.affinity > bunny.power.affinity)
  assert.ok(gorilla.resilience.affinity > bunny.resilience.affinity)
  assert.ok(bunny.charm.affinity > bunny.resilience.affinity)
  assert.ok(anglerfish.seaSpeed.affinity > anglerfish.landSpeed.affinity)
})

test('hatchlings save their rolls and existing pets get the same scores after care or renaming', () => {
  const legacy: PetGarden = { kind: 'pet', animalId: 6, hatchedAt: 123_456 }
  const hatched = hatchGardenPet(legacy.animalId, legacy.hatchedAt, 'male')
  assert.deepEqual(hatched.stats, getGardenPetStats(legacy, legacy.hatchedAt))
  assert.deepEqual(getGardenPetStats({ ...legacy, name: 'Dort', lastFedAt: 789_000 }, legacy.hatchedAt), hatched.stats)
  assert.deepEqual(mergeGardenAdoptions(legacy, hatched).stats, hatched.stats)
  assert.deepEqual(mergeGardenAdoptions(hatched, legacy).stats, hatched.stats)
})

test('a visitor keeps the same stats through inspection, adoption, and merging with an older save', () => {
  const now = Date.UTC(2026, 11, 19, 8)
  const garden = hatchGardenPet(0, now - 1_000, 'female')
  const visitor = getGardenVisitor(garden, now)
  assert.ok(visitor?.stats)
  assert.deepEqual(getGardenVisitor(garden, now + 60_000)?.stats, visitor.stats)
  const adopted = adoptGardenVisitor(garden, visitor.visitDay, now + 60_000)
  assert.ok(adopted?.adopted?.[0])
  assert.deepEqual(adopted.adopted[0].stats, visitor.stats)
  const olderSave = { ...garden, adopted: [{ ...visitor, stats: undefined }] }
  assert.deepEqual(mergeGardenAdoptions(olderSave, adopted).adopted?.[0].stats, visitor.stats)
})

test('animals saved before skateboarding keep their rolls and gain a skateboarding score for their species', () => {
  const squirrel = hatchGardenPet(12, 5_000, 'male')
  const { skateboarding: _, ...older } = squirrel.stats!
  assert.deepEqual(getGardenPetStats({ ...squirrel, stats: older as GardenStats }, squirrel.hatchedAt), squirrel.stats)
  const monkey = assignGardenStats(59, 'monkey').skateboarding.affinity
  const whale = assignGardenStats(20, 'whale').skateboarding.affinity
  assert.ok(monkey >= 95 && whale < 30)
})
