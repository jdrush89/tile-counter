import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import type { Tally, TallyEvent } from './account-data.ts'
import { getComparisonGraph, getGoal, getGoalGraph, getGoalTotals, startOfGoalPeriod } from './goals.ts'

const tally: Tally = { id: 'a', title: 'Coffee', count: 40, color: 'blue', animalType: 0, goal: 5 }
const date = (day: number, hour = 0) => new Date(2026, 1, day, hour).getTime()
const entry = (day: number, change: number, hour = 0): TallyEvent => ({ tallyId: 'a', timestamp: date(day, hour), change })

test('existing numeric goals stay lifetime minimums and zero is a valid maximum', () => {
  assert.deepEqual(getGoal(tally), { amount: 5, period: 'lifetime', direction: 'at-least' })
  assert.deepEqual(getGoal({ ...tally, goal: 0, goalPeriod: 'daily', goalDirection: 'at-most' }), { amount: 0, period: 'daily', direction: 'at-most' })
  assert.equal(getGoalTotals([tally], [entry(9, 8)], date(9, 12)).get('a'), 40)
})

test('local goal periods include their boundary and exclude future events and other tiles', () => {
  const now = date(9, 12)
  const events = [entry(0, 100), entry(1, 4), entry(8, 3), entry(9, 2), entry(9, -1, 11), entry(9, 100, 13), { ...entry(9, 100), tallyId: 'b' }]
  assert.equal(startOfGoalPeriod(new Date(date(8)), 'weekly'), date(2))
  assert.equal(getGoalTotals([{ ...tally, goalPeriod: 'weekly' }], events, now).get('a'), 1)
  assert.equal(getGoalTotals([{ ...tally, goalPeriod: 'monthly' }], events, now).get('a'), 8)
  assert.equal(getGoalTotals([{ ...tally, goalPeriod: 'daily' }], events, date(10)).get('a'), 0)
})

test('graph carries activity before the visible range, resets on Monday, and keeps the dotted target level', () => {
  const events = [entry(9, 2), entry(2, 4), entry(7, 3), entry(8, -1), entry(9, 7, 16)]
  assert.deepEqual(getGoalGraph({ ...tally, goalPeriod: 'weekly' }, events, 3, date(9, 12)), [
    { date: date(7), total: 7, target: 5 },
    { date: date(8), total: 6, target: 5 },
    { date: date(9), total: 2, target: 5 },
  ])
  assert.deepEqual(getGoalGraph(tally, events, 3, date(9, 12)).map(point => point.total), [39, 38, 40])
})

test('comparison aligns selected tiles by date without mixing their entries or targets', () => {
  const second = { ...tally, id: 'b', count: 8, goal: undefined }
  const first = { ...tally, goalPeriod: 'daily' as const }
  const events = [entry(8, 2), entry(9, 3), { ...entry(9, 1), tallyId: 'b' }]
  const graph = getComparisonGraph([second, first], events, 2, date(9, 12))
  assert.deepEqual(graph.map(point => [point.date, point.values.map(value => [value.total, value.target])]), [
    [date(8), [[7, undefined], [2, 5]]],
    [date(9), [[8, undefined], [3, 5]]],
  ])
  assert.deepEqual(getComparisonGraph([], events, 2, date(9, 12)), [])
})
