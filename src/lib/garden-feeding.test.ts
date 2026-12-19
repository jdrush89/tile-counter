import assert from 'node:assert/strict'
import { test } from 'node:test'
import { startGardenActivity, type GardenActivity } from './garden-activity.ts'
import { stepGardenFeeding, type GardenFood } from './garden-feeding.ts'
import { getGardenCare, GARDEN_DAY_MS } from './garden.ts'

const pet = (id: string, x: number): GardenActivity => ({ ...startGardenActivity(id, 0, false), x })
const bag = (id: number, x: number): GardenFood => ({ id, x, height: 100, droppedAt: 0, fallMs: 300 })
const widths = new Map([['left', 0.1], ['right', 0.05]])
const free = new Set<string>()
const hungry = () => true

test('animals wait for landing, then race; the earlier arrival is the only one to eat', () => {
  const pets = [pet('left', 0.4), pet('right', 0.57)]
  const food = [bag(1, 0.5)]
  const falling = stepGardenFeeding(pets, food, 299, 0.1, free, false, widths, hungry)
  assert.deepEqual(falling.pets, pets)
  assert.deepEqual(falling.food, food)

  const landed = stepGardenFeeding(pets, food, 400, 0.1, free, false, widths, hungry)
  assert.deepEqual(landed.food, [])
  assert.deepEqual(landed.eaters, ['left'])
  assert.equal(landed.pets[0].action, 'eat')
  assert.notEqual(landed.pets[1].action, 'eat')
  const after = stepGardenFeeding(landed.pets, landed.food, 1_300, 0.9, free, false, widths, hungry)
  assert.deepEqual(after.pets.map(pet => pet.action), ['look', 'look'])
})

test('independent drops feed different animals, which finish eating without taking another bag while full', () => {
  const food = [bag(1, 0.02), bag(2, 0.98), bag(3, 0.32)]
  const fed = stepGardenFeeding([pet('left', 0), pet('right', 1)], food, 400, 0.1, free, true, widths, hungry)
  assert.deepEqual(fed.pets.map(pet => pet.action), ['eat', 'eat'])
  assert.deepEqual(fed.food, [food[2]])
  const fullness = (now: number) => () => getGardenCare({ animalId: 0, hatchedAt: 0, lastFedAt: 400 }, now).hunger < 100
  const busy = stepGardenFeeding(fed.pets, fed.food, 500, 0.1, free, true, widths, fullness(500))
  assert.deepEqual(busy.pets.map(pet => pet.action), ['eat', 'eat'])
  assert.deepEqual(busy.food, [food[2]])
  const finished = stepGardenFeeding(busy.pets, busy.food, 1_400, 0.9, free, true, widths, fullness(1_400))
  const next = stepGardenFeeding(finished.pets, finished.food, 1_433, 0.033, free, true, widths, fullness(1_433))
  assert.deepEqual(next.food, [food[2]])
  assert.deepEqual(next.eaters, [])
  assert.deepEqual(next.pets.map(pet => pet.action), ['look', 'look'])
  const expired = stepGardenFeeding(next.pets, next.food, 8_000, 0.033, free, true, widths, fullness(8_000))
  assert.deepEqual(expired.food, [])
})

test('a full animal stops chasing and leaves the bag for a hungry animal', () => {
  const left = pet('left', 0)
  const food = [bag(1, 0.32)]
  const chasing = stepGardenFeeding([left], food, 400, 0.1, free, false, widths, hungry)
  assert.equal(chasing.pets[0].foodId, 1)

  const fed = stepGardenFeeding([...chasing.pets, pet('right', 1)], food, 500, 0.1, free, true, widths, id =>
    getGardenCare({ animalId: 0, hatchedAt: id === 'left' ? 0 : -GARDEN_DAY_MS }, 500).hunger < 100)
  assert.equal(fed.pets[0].x, chasing.pets[0].x)
  assert.equal(fed.pets[0].action, 'look')
  assert.equal(fed.pets[0].foodId, undefined)
  assert.deepEqual(fed.eaters, ['right'])
})

test('an uneaten bag expires exactly eight seconds after the drop and ends pursuit', () => {
  const left = pet('left', 0)
  const food = [bag(1, 0.98)]
  const chasing = stepGardenFeeding([left], food, 7_999, 0.1, free, false, widths, hungry)
  assert.deepEqual(chasing.food, food)
  assert.equal(chasing.pets[0].action, 'run')
  assert.ok(chasing.pets[0].x > left.x)
  const expired = stepGardenFeeding(chasing.pets, chasing.food, 8_000, 0.1, free, true, widths, hungry)
  assert.deepEqual(expired.food, [])
  assert.deepEqual(expired.eaters, [])
  assert.equal(expired.pets[0].action, 'look')
})
