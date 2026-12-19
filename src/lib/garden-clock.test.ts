import assert from 'node:assert/strict'
import { test } from 'node:test'
import { startGardenActivity, stepGardenActivity } from './garden-activity.ts'
import { getGardenTime, isGardenBedtime, setGardenSleep } from './garden-clock.ts'
import { stepGardenFeeding } from './garden-feeding.ts'

const local = (hour: number, minute = 0) => new Date(2026, 11, 19, hour, minute).getTime()

test('local dawn and dusk separate opposite sleep schedules for diurnal and nocturnal species', () => {
  assert.equal(getGardenTime(local(5, 59)), 'night')
  assert.equal(getGardenTime(local(6)), 'dawn')
  assert.equal(getGardenTime(local(12)), 'day')
  assert.equal(getGardenTime(local(17)), 'dusk')
  assert.equal(getGardenTime(local(18)), 'night')
  for (const time of ['dawn', 'day', 'dusk', 'night'] as const) {
    assert.equal(isGardenBedtime(0, time), time === 'night')
    assert.equal(isGardenBedtime(7, time), time !== 'night')
  }
})

test('sleep holds position, ends conversations, and leaves food available for an awake animal', () => {
  const pet = { ...startGardenActivity('dog', 0, false), action: 'talk' as const, partner: 'cat', foodId: 7 }
  const partner = { ...startGardenActivity('cat', 1, false), action: 'talk' as const, partner: 'dog' }
  const sleeping = setGardenSleep(pet, true)
  assert.equal(sleeping.foodId, undefined)
  const [resting, awake] = stepGardenActivity([sleeping, partner], 0.1, new Set(), false, () => 0)
  assert.equal(resting.action, 'sleep')
  assert.equal(resting.x, pet.x)
  assert.equal(awake.action, 'look')
  const bag = { id: 8, x: pet.x, height: 80, droppedAt: 0, fallMs: 200 }
  const widths = new Map([['dog', 0.1], ['cat', 0.1]])
  const onlySleeper = stepGardenFeeding([resting], [bag], 500, 0.1, new Set(), true, widths, () => true)
  assert.deepEqual(onlySleeper.food, [bag])
  assert.deepEqual(onlySleeper.eaters, [])
  const both = stepGardenFeeding([resting, awake], [bag], 500, 0.1, new Set(), true, widths, () => true)
  assert.deepEqual(both.eaters, ['cat'])
  assert.equal(setGardenSleep(resting, false).action, 'look')
  assert.equal(setGardenSleep(resting, false).x, pet.x)
})
