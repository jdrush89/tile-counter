// Holiday seasons, in the order they win when two overlap.
export const HOLIDAYS = ['newyear', 'valentine', 'stpatrick', 'easter', 'july4', 'halloween', 'thanksgiving', 'christmas'] as const
export type Holiday = typeof HOLIDAYS[number]

export const HOLIDAY_NAMES: Record<Holiday, string> = {
  newyear: 'New Year’s',
  valentine: 'Valentine’s Day',
  stpatrick: 'St. Patrick’s Day',
  easter: 'Easter',
  july4: 'Fourth of July',
  halloween: 'Halloween',
  thanksgiving: 'Thanksgiving',
  christmas: 'Christmas',
}

// What the shop sells during each season. Bought pieces come out of storage whenever their holiday comes round.
export const HOLIDAY_ITEMS = {
  newyear: ['bigclock', 'partyballoons'],
  valentine: ['teddy', 'heartballoons'],
  stpatrick: ['potofgold', 'clover'],
  easter: ['basket', 'eggtree'],
  july4: ['flagpole', 'grill'],
  halloween: ['cauldron', 'ghost'],
  thanksgiving: ['turkey', 'cornucopia'],
  christmas: ['reindeer', 'candycane', 'snowman'],
} as const
export type HolidayItem = typeof HOLIDAY_ITEMS[Holiday][number]
export const HOLIDAY_STOCK = [
  ...HOLIDAY_ITEMS.newyear, ...HOLIDAY_ITEMS.valentine, ...HOLIDAY_ITEMS.stpatrick, ...HOLIDAY_ITEMS.easter,
  ...HOLIDAY_ITEMS.july4, ...HOLIDAY_ITEMS.halloween, ...HOLIDAY_ITEMS.thanksgiving, ...HOLIDAY_ITEMS.christmas,
] as const

const DAY_MS = 86_400_000
const dayNumber = (year: number, month: number, day: number) => Date.UTC(year, month - 1, day) / DAY_MS

// Gregorian Easter Sunday (the anonymous algorithm), as a day number.
function easterDay(year: number) {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - Math.floor(b / 4) - g + 15) % 30
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  return dayNumber(year, month, ((h + l - 7 * m + 114) % 31) + 1)
}

// The fourth Thursday of November.
function thanksgivingDay(year: number) {
  const first = dayNumber(year, 11, 1)
  const weekday = new Date(first * DAY_MS).getUTCDay()
  return first + ((4 - weekday + 7) % 7) + 21
}

// Which holiday season a local date (YYYY-MM-DD) falls in, if any.
export function holidayForDate(key: string): Holiday | undefined {
  const [year, month, day] = key.split('-').map(Number)
  const today = dayNumber(year, month, day)
  const within = (from: number, to: number) => today >= from && today <= to
  const on = (fromMonth: number, fromDay: number, toMonth: number, toDay: number) =>
    within(dayNumber(year, fromMonth, fromDay), dayNumber(year, toMonth, toDay))
  const easter = easterDay(year)
  const thanksgiving = thanksgivingDay(year)
  if (month === 12 && day === 31 || month === 1 && day <= 2) return 'newyear'
  if (on(2, 7, 2, 15)) return 'valentine'
  if (on(3, 10, 3, 17)) return 'stpatrick'
  if (within(easter - 7, easter + 1)) return 'easter'
  if (on(6, 29, 7, 5)) return 'july4'
  if (on(10, 15, 11, 1)) return 'halloween'
  if (within(thanksgiving - 7, thanksgiving + 3)) return 'thanksgiving'
  if (on(12, 1, 12, 30)) return 'christmas'
}

export const BALL_DROP_MS = 60_000

// Like the ball in Times Square, the New Year's ball slides down its pole over the last minute before midnight
// Eastern Standard Time, whatever the device's time zone. Gives the year it brings in, when that midnight is, and
// how far down the ball is, from 0 at the top to 1 at the bottom.
export function ballDrop(now: number) {
  const eastern = new Date(now - 5 * 3_600_000)
  const year = eastern.getUTCFullYear() + (eastern.getUTCMonth() >= 6 ? 1 : 0)
  const midnight = Date.UTC(year, 0, 1, 5)
  return { year, midnight, progress: Math.min(1, Math.max(0, 1 - (midnight - now) / BALL_DROP_MS)) }
}

export function holidayOfItem(item: string): Holiday | undefined {
  return HOLIDAYS.find(holiday => (HOLIDAY_ITEMS[holiday] as readonly string[]).includes(item))
}
