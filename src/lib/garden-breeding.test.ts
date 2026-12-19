import assert from 'node:assert/strict'
import { test } from 'node:test'
import { GARDEN_DAY_MS, getGardenEggHatchTime, getGardenEggWarmth, hatchGardenBroods, layGardenEgg, mergeGardenAdoptions, rubGardenEgg, tryGardenBreeding, type PetGarden } from './garden.ts'
import { GARDEN_BASE_AFFINITIES, GARDEN_STAT_KEYS } from './garden-stats.ts'

const now = Date.UTC(2026, 11, 19, 12)
const hour = GARDEN_DAY_MS / 24
const adult = now - 40 * GARDEN_DAY_MS
const mother = { kind: 'pet', animalId: 6, gender: 'female', hatchedAt: adult } as const
const father = { animalId: 5, gender: 'male', hatchedAt: adult, paletteId: 18, visitDay: 4 } as const
const garden: PetGarden = { ...mother, adopted: [father] }

test('only opposite-gender adults can lay an egg, and the chance is not guaranteed', () => {
  assert.equal(tryGardenBreeding(mother, now, () => 0), undefined)
  assert.equal(tryGardenBreeding({ ...garden, adopted: [{ ...father, gender: 'female' }] }, now, () => 0), undefined)
  assert.equal(tryGardenBreeding({ ...garden, adopted: [{ ...father, hatchedAt: now }] }, now, () => 0), undefined)
  assert.equal(tryGardenBreeding(garden, now, () => 0.3), undefined)
  const egg = tryGardenBreeding(garden, now, () => 0)
  assert.ok(egg)
  const laid = layGardenEgg(garden, egg)
  assert.ok(laid?.kind === 'pet')
  assert.equal(tryGardenBreeding(laid, now + hour, () => 0), undefined)
})

test('either parent supplies the species and the other supplies colors and a possible starting boost', () => {
  for (const [choice, species, palette] of [[0, 6, 18], [0.8, 5, 6]]) {
    const rolls = [0, 0, 0, choice, 0, 0, 0]
    const egg = tryGardenBreeding(garden, now, () => rolls.shift()!)
    assert.ok(egg)
    assert.equal(egg.animalId, species)
    assert.equal(egg.paletteId, palette)
    const base = GARDEN_BASE_AFFINITIES[species]
    assert.deepEqual(GARDEN_STAT_KEYS.map(key => egg.stats[key].affinity), [...base])
    assert.ok(egg.stats.power.current > Math.round(base[0] / 5))
    assert.equal(egg.stats.charm.current, Math.round(base[5] / 5))
  }
})

test('eggs take a full day unless warmed; overlapping rubs and synced copies do not double-count', () => {
  const egg = tryGardenBreeding(garden, now, () => 0)
  assert.ok(egg)
  const laid = layGardenEgg(garden, egg)
  assert.ok(laid?.kind === 'pet')
  assert.equal(getGardenEggHatchTime(egg), now + GARDEN_DAY_MS)
  assert.equal(hatchGardenBroods(laid, now + GARDEN_DAY_MS - 1), laid)
  const first = rubGardenEgg(laid, egg.id, now + hour)
  const second = rubGardenEgg(laid, egg.id, now + hour * 1.5)
  assert.ok(first?.kind === 'pet' && second?.kind === 'pet')
  const merged = mergeGardenAdoptions(first, second)
  const warm = merged.broods?.[0]
  assert.ok(warm)
  assert.equal(getGardenEggWarmth(warm, now + hour * 2), 50)
  assert.equal(getGardenEggWarmth(warm, now + hour * 3), 0)
  const hatchAt = now + GARDEN_DAY_MS - hour * 1.5 / 8
  assert.equal(getGardenEggHatchTime(warm), hatchAt)
  assert.equal(hatchGardenBroods(merged, hatchAt - 1), merged)
  const hatched = hatchGardenBroods(merged, hatchAt + hour)
  assert.ok(hatched?.kind === 'pet')
  const child = mergeGardenAdoptions(hatched, laid).broods?.[0].child
  assert.equal(child?.hatchedAt, hatchAt)
  assert.deepEqual(child?.stats, egg.stats)
  assert.equal(child?.paletteId, 18)
})
