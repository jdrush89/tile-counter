import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mergeAccountData, EMPTY_ACCOUNT_DATA } from './account-data.ts'
import { getGardenPetStats, type PetGarden } from './garden.ts'
import {
  abilities, countingCoins, enterCompetition, gameEventSchema, gardenProgress, mergeGameEvents,
  petKey, prize, SPORTS, sportForDate, SPORT_STATS, TIERS, TREAT_MS, type GameEvent,
} from './garden-game.ts'
import { getHistoryDateKey } from './history.ts'

const garden: PetGarden = {
  kind: 'pet', animalId: 5, hatchedAt: 123, name: 'Dash', paletteId: 4,
  adopted: [{ animalId: 22, hatchedAt: 234, name: 'Slug', visitDay: 2 }],
}
const key = petKey(garden, 'starter')
const date = '2026-12-13'
const noon = new Date(`${date}T12:00:00`).getTime()
const credit: GameEvent = { kind: 'count', date, coins: countingCoins(400, 400), at: noon }

test('the calendar chooses the same sport offline and never repeats across adjacent days', () => {
  const seen = new Set()
  let previous
  for (let i = 0; i < 800; i++) {
    const day = getHistoryDateKey(new Date(2026, 11, 10 + i))
    const sport = sportForDate(day)
    assert.equal(sport, sportForDate(day))
    assert.notEqual(sport, previous)
    previous = sport
    seen.add(sport)
  }
  assert.deepEqual(seen, new Set(SPORTS))
})

test('sync keeps only the first counting reward, even if a later attempt scored higher', () => {
  const first = { ...credit, at: noon - 20, coins: countingCoins(200, 400) }
  assert.ok(countingCoins(0, 400) < first.coins && first.coins < credit.coins)
  const local = { ...EMPTY_ACCOUNT_DATA, gardenGame: [credit] }
  const remote = { ...EMPTY_ACCOUNT_DATA, gardenGame: [first] }
  const merged = mergeAccountData(EMPTY_ACCOUNT_DATA, local, remote).data
  assert.deepEqual(merged, mergeAccountData(EMPTY_ACCOUNT_DATA, remote, local).data)
  assert.equal(gardenProgress(merged.gardenGame!).coins, first.coins)
  assert.deepEqual(mergeAccountData(merged, merged, EMPTY_ACCOUNT_DATA).data, merged)
})

test('purchases cannot overdraw, duplicate scenery, or consume a treat twice; boosts expire without altering affinity', () => {
  const events: GameEvent[] = [
    credit,
    { kind: 'buy', at: noon + 1, id: 'a', item: 'bench' },
    { kind: 'buy', at: noon + 2, id: 'b', item: 'bench' },
    { kind: 'buy', at: noon + 3, id: 'c', item: 'arch' },
    { kind: 'buy', at: noon + 4, id: 'd', item: 'berries' },
    { kind: 'use', at: noon + 5, id: 'e', item: 'berries', pet: key },
    { kind: 'use', at: noon + 6, id: 'f', item: 'berries', pet: petKey(garden, '2') },
  ]
  const progress = gardenProgress(mergeGameEvents(events, events.slice(2)))
  assert.equal(progress.coins, 35)
  assert.equal(progress.rejected, 2)
  assert.deepEqual([...progress.decorations], ['bench'])
  assert.equal(progress.stock.berries, 0)
  const base = getGardenPetStats(garden, garden.hatchedAt)
  const trained = progress.training.get(key)
  const expires = noon + 5 + TREAT_MS
  const boosted = abilities(base, trained, expires - 1)
  assert.equal(boosted.landSpeed.current, base.landSpeed.current + 5)
  assert.equal(boosted.landSpeed.affinity, base.landSpeed.affinity)
  assert.equal(boosted.power.current, base.power.current)
  assert.equal(abilities(base, trained, expires).landSpeed.current, base.landSpeed.current)
  assert.ok(enterCompetition(garden, 'starter', progress, noon + 10)!.field[0].score >
    enterCompetition(garden, 'starter', gardenProgress([]), noon + 10)!.field[0].score)
})

test('a saved entry locks all animals, awards only one prize on merge, and trains just the entrant', () => {
  const empty = gardenProgress([])
  const winner = enterCompetition(garden, 'starter', empty, noon)!
  const slower = enterCompetition(garden, '2', empty, noon + 1)!
  assert.equal(winner.sport, 'Racing')
  assert.equal(winner.field.length, 4)
  assert.equal(winner.field[0].paletteId, 4)
  assert.equal(prize(winner).place, 1)
  assert.ok(prize(slower).coins < prize(winner).coins)
  assert.equal(gardenProgress([slower]).trophies.length, 0)
  assert.ok(slower.xp.landSpeed)
  const saved = gameEventSchema.parse(JSON.parse(JSON.stringify(winner)))
  const progress = gardenProgress(mergeGameEvents([slower], [saved]))
  assert.equal(enterCompetition(garden, '2', progress, noon + 100), undefined)
  assert.equal(progress.coins, prize(winner).coins)
  assert.deepEqual(progress.trophies, [winner])
  assert.equal(progress.training.has(petKey(garden, '2')), false)
  const skill = progress.training.get(key)!
  assert.deepEqual(skill.tiers, { Racing: 1 })
  const base = getGardenPetStats(garden, garden.hatchedAt)
  const trained = abilities(base, skill, noon)
  assert.ok(trained.landSpeed.current > base.landSpeed.current)
  assert.equal(trained.landSpeed.affinity, base.landSpeed.affinity)
  assert.equal(trained.seaSpeed.current, base.seaSpeed.current)
  const tomorrow = enterCompetition(garden, 'starter', progress, new Date(2026, 11, 14).getTime())!
  assert.equal(tomorrow.tier, 0)
  assert.notEqual(tomorrow.sport, winner.sport)
  assert.deepEqual(Object.keys(tomorrow.xp), SPORT_STATS[tomorrow.sport])
})

test('higher affinity earns more XP at the same placement; tiers increase difficulty and stop at Diamond', () => {
  const stats = getGardenPetStats(garden, garden.hatchedAt)
  const star = { ...garden, stats: { ...stats, landSpeed: { affinity: 100, current: 60 } } }
  const low = { ...star, stats: { ...stats, landSpeed: { affinity: 1, current: 60 } } }
  const empty = gardenProgress([])
  assert.ok(enterCompetition(star, 'starter', empty, noon)!.xp.landSpeed! >
    enterCompetition(low, 'starter', empty, noon)!.xp.landSpeed!)
  const events: GameEvent[] = []
  let previous = 0
  for (let i = 0; events.length < 6 && i < 100; i++) {
    const when = new Date(2026, 11, 13 + i)
    if (sportForDate(getHistoryDateKey(when)) !== 'Racing') continue
    const entry = enterCompetition(star, 'starter', gardenProgress(events), when.getTime())!
    assert.equal(entry.tier, Math.min(events.length, TIERS.length - 1))
    if (events.length < TIERS.length) assert.ok(entry.field[1].score > previous)
    previous = entry.field[1].score
    events.push(entry)
  }
  assert.equal(gardenProgress(events).trophies.length, 6)
})
