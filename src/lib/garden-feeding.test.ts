import assert from 'node:assert/strict'
import { test } from 'node:test'
import { startGardenActivity, type GardenActivity } from './garden-activity.ts'
import { stepGardenFeeding, type GardenFood } from './garden-feeding.ts'

const pet = (id: string, x: number): GardenActivity => ({ ...startGardenActivity(id, 0, false), x })
const bag = (id: number, x: number): GardenFood => ({ id, x, height: 100, droppedAt: 0, fallMs: 300 })
const widths = new Map([['left', 0.1], ['right', 0.05]])
const free = new Set<string>()

test('animals wait for landing, then race; the earlier arrival is the only one to eat', () => {
  const pets = [pet('left', 0.4), pet('right', 0.57)]
  const food = [bag(1, 0.5)]
  const falling = stepGardenFeeding(pets, food, 299, 0.1, free, false, widths)
  assert.deepEqual(falling.pets, pets)
  assert.deepEqual(falling.food, food)

  const landed = stepGardenFeeding(pets, food, 400, 0.1, free, false, widths)
  assert.deepEqual(landed.food, [])
  assert.deepEqual(landed.eaters, ['left'])
  assert.equal(landed.pets[0].action, 'eat')
  assert.notEqual(landed.pets[1].action, 'eat')
  const after = stepGardenFeeding(landed.pets, landed.food, 1_300, 0.9, free, false, widths)
  assert.deepEqual(after.pets.map(pet => pet.action), ['look', 'look'])
})

test('independent drops can be eaten by different animals and by the same animal after it finishes', () => {
  const food = [bag(1, 0.02), bag(2, 0.98), bag(3, 0.32)]
  const fed = stepGardenFeeding([pet('left', 0), pet('right', 1)], food, 400, 0.1, free, true, widths)
  assert.deepEqual(fed.pets.map(pet => pet.action), ['eat', 'eat'])
  assert.deepEqual(fed.food, [food[2]])
  const busy = stepGardenFeeding(fed.pets, fed.food, 500, 0.1, free, true, widths)
  assert.deepEqual(busy.food, [food[2]])
  const finished = stepGardenFeeding(busy.pets, busy.food, 1_400, 0.9, free, true, widths)
  const next = stepGardenFeeding(finished.pets, finished.food, 1_433, 0.033, free, true, widths)
  assert.deepEqual(next.food, [])
  assert.equal(next.pets[0].action, 'eat')
})

test('an uneaten bag expires exactly eight seconds after the drop and ends pursuit', () => {
  const left = pet('left', 0)
  const food = [bag(1, 0.98)]
  const chasing = stepGardenFeeding([left], food, 7_999, 0.1, free, false, widths)
  assert.deepEqual(chasing.food, food)
  assert.equal(chasing.pets[0].action, 'run')
  assert.ok(chasing.pets[0].x > left.x)
  const expired = stepGardenFeeding(chasing.pets, chasing.food, 8_000, 0.1, free, true, widths)
  assert.deepEqual(expired.food, [])
  assert.deepEqual(expired.eaters, [])
  assert.equal(expired.pets[0].action, 'look')
})
