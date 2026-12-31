import assert from 'node:assert/strict'
import test from 'node:test'
import { ballDrop, HOLIDAYS, HOLIDAY_ITEMS, HOLIDAY_STOCK, holidayForDate, holidayOfItem } from './garden-holiday.ts'

test('each season starts and ends on its own dates', () => {
  const cases: [string, string | undefined][] = [
    ['2026-12-31', 'newyear'], ['2027-01-02', 'newyear'], ['2027-01-03', undefined],
    ['2027-02-06', undefined], ['2027-02-07', 'valentine'], ['2027-02-15', 'valentine'], ['2027-02-16', undefined],
    ['2027-03-10', 'stpatrick'], ['2027-03-17', 'stpatrick'],
    ['2026-06-28', undefined], ['2026-06-29', 'july4'], ['2026-07-05', 'july4'], ['2026-07-06', undefined],
    ['2026-10-14', undefined], ['2026-10-15', 'halloween'], ['2026-11-01', 'halloween'], ['2026-11-02', undefined],
    ['2026-12-01', 'christmas'], ['2026-12-25', 'christmas'], ['2026-12-30', 'christmas'],
  ]
  for (const [day, holiday] of cases) assert.equal(holidayForDate(day), holiday, day)
})

test('Easter and Thanksgiving follow the calendar', () => {
  // Easter Sundays: 2026-04-05, 2027-03-28, 2025-04-20. Thanksgivings: 2026-11-26, 2027-11-25.
  assert.equal(holidayForDate('2026-04-05'), 'easter')
  assert.equal(holidayForDate('2026-03-29'), 'easter')
  assert.equal(holidayForDate('2026-03-28'), undefined)
  assert.equal(holidayForDate('2026-04-06'), 'easter')
  assert.equal(holidayForDate('2026-04-07'), undefined)
  assert.equal(holidayForDate('2027-03-28'), 'easter')
  assert.equal(holidayForDate('2025-04-20'), 'easter')
  assert.equal(holidayForDate('2026-11-18'), undefined)
  assert.equal(holidayForDate('2026-11-19'), 'thanksgiving')
  assert.equal(holidayForDate('2026-11-29'), 'thanksgiving')
  assert.equal(holidayForDate('2026-11-30'), undefined)
  assert.equal(holidayForDate('2027-11-25'), 'thanksgiving')
})

test('every holiday can be reached some day of the year', () => {
  const seen = new Set<string | undefined>()
  for (let day = 0; day < 366; day++) seen.add(holidayForDate(new Date(Date.UTC(2028, 0, 1 + day)).toISOString().slice(0, 10)))
  for (const holiday of HOLIDAYS) assert.ok(seen.has(holiday), holiday)
})

test('every shop piece belongs to exactly one holiday', () => {
  assert.equal(new Set(HOLIDAY_STOCK).size, HOLIDAY_STOCK.length)
  for (const holiday of HOLIDAYS) for (const item of HOLIDAY_ITEMS[holiday]) assert.equal(holidayOfItem(item), holiday)
  assert.equal(holidayOfItem('sofa'), undefined)
})

test('the New Year\'s ball drops over the last minute before midnight Eastern time and stays down', () => {
  const at = (iso: string) => ballDrop(Date.parse(iso))
  assert.deepEqual(at('2026-12-31T19:34:00Z'), { year: 2027, midnight: Date.parse('2027-01-01T05:00:00Z'), progress: 0 })
  assert.equal(at('2027-01-01T04:59:00Z').progress, 0)
  assert.equal(at('2027-01-01T04:59:30Z').progress, 0.5)
  assert.equal(at('2027-01-01T05:00:00Z').progress, 1)
  assert.deepEqual(at('2027-01-02T23:00:00Z'), { year: 2027, midnight: Date.parse('2027-01-01T05:00:00Z'), progress: 1 })
})
