import { test } from 'node:test'
import assert from 'node:assert/strict'
import { weatherForDate, WEATHERS, type Weather } from './garden-weather.ts'

const days = (year: number, months: number[]) => months.flatMap(month =>
  Array.from({ length: 28 }, (_, day) => `${year}-${String(month).padStart(2, '0')}-${String(day + 1).padStart(2, '0')}`))

test('every device sees the same weather for a date', () => {
  for (const key of days(2026, [1, 7])) assert.equal(weatherForDate(key), weatherForDate(key))
})

test('a year brings every kind of weather', () => {
  const seen = new Set(days(2026, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]).map(weatherForDate))
  assert.deepEqual([...seen].sort(), [...WEATHERS].sort())
})

test('snow only falls from November to March', () => {
  const warm = days(2026, [4, 5, 6, 7, 8, 9, 10]).concat(days(2027, [4, 5, 6, 7, 8, 9, 10]))
  assert.ok(warm.every(key => weatherForDate(key) !== 'snowy'))
  const winter = days(2026, [1, 2, 12]).map(weatherForDate)
  const share = (kind: Weather) => winter.filter(weather => weather === kind).length / winter.length
  assert.ok(share('snowy') > 0.2, `winter snow share ${share('snowy')}`)
})
