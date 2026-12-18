import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { EMPTY_ACCOUNT_DATA, mergeAccountData, type AccountData, type Tally } from './account-data.ts'
import type { PetGarden } from './garden.ts'

const tally = (id: string, count: number): Tally => ({ id, title: id, count, color: 'blue', animalType: 0 })
const data = (tallies: Tally[]): AccountData => ({ ...EMPTY_ACCOUNT_DATA, tallies })

test('merges independent tally changes from both devices', () => {
  const result = mergeAccountData(data([tally('a', 1), tally('b', 1)]), data([tally('a', 2), tally('b', 1)]), data([tally('a', 1), tally('b', 3)]))
  assert.deepEqual(result.data.tallies, [tally('a', 2), tally('b', 3)])
  assert.equal(result.conflicts.length, 0)
})

test('requires a choice for concurrent edits and deletions', () => {
  const base = data([tally('a', 1)])
  const local = data([tally('a', 2)])
  const remote = data([])
  assert.equal(mergeAccountData(base, local, remote).conflicts.length, 1)
  assert.deepEqual(mergeAccountData(base, local, remote, { a: 'local' }).data, local)
  assert.deepEqual(mergeAccountData(base, local, remote, { a: 'remote' }).data, remote)
})

test('keeps duplicate history entries together with their tally', () => {
  const local = data([tally('a', 2)])
  local.tallyEvents = [
    { tallyId: 'a', timestamp: 1, change: 1 },
    { tallyId: 'a', timestamp: 1, change: 1 },
  ]
  const result = mergeAccountData(EMPTY_ACCOUNT_DATA, local, EMPTY_ACCOUNT_DATA)
  assert.deepEqual(result.data.tallyEvents, local.tallyEvents)
})

test('garden changes sync independently of tally changes and require a choice on divergence', () => {
  const base: AccountData = { ...data([tally('a', 1)]), garden: { kind: 'egg', animalId: 0 } }
  const hatched: AccountData = { ...base, garden: { kind: 'pet', animalId: 0, hatchedAt: 500 } }
  const counted = { ...base, tallies: [tally('a', 2)] }
  assert.deepEqual(mergeAccountData(base, counted, hatched), {
    data: { ...counted, garden: hatched.garden },
    conflicts: [],
  })

  const other: AccountData = { ...base, garden: { kind: 'egg', animalId: 1 } }
  const { conflicts } = mergeAccountData(base, hatched, other)
  assert.equal(conflicts.length, 1)
  assert.equal(conflicts[0].kind, 'garden')
  assert.deepEqual(mergeAccountData(base, hatched, other, { [conflicts[0].id]: 'remote' }).data.garden, other.garden)
  assert.deepEqual(mergeAccountData(hatched, hatched, data([tally('a', 3)])).data.garden, hatched.garden)
})

test('adoptions for the same starter combine across devices and older saves cannot remove them', () => {
  const starter: PetGarden = { kind: 'pet', animalId: 0, hatchedAt: 500 }
  const first = { animalId: 2, hatchedAt: 800, visitDay: 30, name: 'Dort', gender: 'female' as const }
  const sameVisit = { ...first, hatchedAt: 900 }
  const second = { animalId: 7, hatchedAt: 1000, visitDay: 31, name: 'Squirtsy', gender: 'male' as const }
  const base = { ...EMPTY_ACCOUNT_DATA, garden: { ...starter, gender: 'male' as const } }
  const local = { ...base, garden: { ...starter, gender: 'male' as const, name: 'Higglesby', adopted: [first] } }
  const remote = { ...base, garden: { ...starter, gender: 'female' as const, adopted: [sameVisit, second] } }
  const expected = { ...base, garden: { ...starter, gender: 'female' as const, name: 'Higglesby', adopted: [first, second] } }
  assert.deepEqual(mergeAccountData(base, local, remote), { data: expected, conflicts: [] })
  assert.deepEqual(mergeAccountData(base, remote, local), { data: expected, conflicts: [] })
  assert.deepEqual(mergeAccountData(expected, expected, base), { data: expected, conflicts: [] })
})

test('concurrent adoptions cannot leave duplicate names in the merged garden', () => {
  const starter: PetGarden = { kind: 'pet', animalId: 0, hatchedAt: 500, name: 'Dort' }
  const base = { ...EMPTY_ACCOUNT_DATA, garden: starter }
  const local = { ...base, garden: { ...starter, adopted: [{ animalId: 2, hatchedAt: 800, visitDay: 30, name: 'Niblet', gender: 'female' as const }] } }
  const remote = { ...base, garden: { ...starter, adopted: [{ animalId: 7, hatchedAt: 900, visitDay: 31, name: 'Niblet', gender: 'male' as const }] } }
  const merged = mergeAccountData(base, local, remote)
  assert.deepEqual(mergeAccountData(base, remote, local), merged)
  const garden = merged.data.garden
  assert.ok(garden?.kind === 'pet' && garden.adopted)
  assert.equal(garden.adopted.length, 2)
  assert.equal(garden.adopted[0].name, 'Niblet')
  assert.equal(garden.adopted[0].gender, 'female')
  assert.notEqual(garden.adopted[1].name, 'Niblet')
  assert.equal(garden.adopted[1].gender, 'male')
  assert.notEqual(garden.adopted[1].name, 'Dort')
})
