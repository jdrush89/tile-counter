import type { Tally, TallyEvent } from './account-data'

export const GOAL_PERIODS = ['lifetime', 'daily', 'weekly', 'monthly'] as const
export const GOAL_DIRECTIONS = ['at-least', 'at-most'] as const
export type GoalPeriod = typeof GOAL_PERIODS[number]
export type GoalDirection = typeof GOAL_DIRECTIONS[number]

export function getGoal(tally: Tally) {
  if (tally.goal === undefined || !Number.isSafeInteger(tally.goal) || tally.goal < 0) return
  return {
    amount: tally.goal,
    period: tally.goalPeriod ?? 'lifetime',
    direction: tally.goalDirection ?? 'at-least',
  }
}

export function startOfGoalPeriod(date: Date, period: Exclude<GoalPeriod, 'lifetime'>) {
  const day = period === 'monthly' ? 1
    : period === 'weekly' ? date.getDate() - (date.getDay() + 6) % 7
    : date.getDate()
  return new Date(date.getFullYear(), date.getMonth(), day).getTime()
}

export function getGoalTotals(tallies: Tally[], events: TallyEvent[], now: number) {
  const starts = new Map<string, number>()
  const totals = new Map<string, number>()
  for (const tally of tallies) {
    const goal = getGoal(tally)
    if (!goal) continue
    totals.set(tally.id, goal.period === 'lifetime' ? tally.count : 0)
    if (goal.period !== 'lifetime') starts.set(tally.id, startOfGoalPeriod(new Date(now), goal.period))
  }
  if (starts.size === 0) return totals
  for (const { tallyId, timestamp, change } of events) {
    const start = starts.get(tallyId)
    if (start !== undefined && timestamp >= start && timestamp <= now) {
      totals.set(tallyId, (totals.get(tallyId) ?? 0) + change)
    }
  }
  return totals
}

export function getGoalGraph(tally: Tally, events: TallyEvent[], days: number, now: number) {
  const goal = getGoal(tally)
  const period = goal?.period ?? 'lifetime'
  const today = new Date(now)
  const dateAt = (offset: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset)
  const firstDay = dateAt(1 - days)
  const start = period === 'lifetime' ? firstDay.getTime() : startOfGoalPeriod(firstDay, period)
  const history = events.filter(event => event.tallyId === tally.id && event.timestamp >= start && event.timestamp <= now)
    .sort((a, b) => a.timestamp - b.timestamp)
  let total = period === 'lifetime' ? tally.count - history.reduce((sum, event) => sum + event.change, 0) : 0
  let index = 0
  return Array.from({ length: days }, (_, day) => {
    const date = dateAt(day + 1 - days)
    const end = dateAt(day + 2 - days).getTime()
    if (period !== 'lifetime' && day > 0 && startOfGoalPeriod(date, period) === date.getTime()) total = 0
    while (index < history.length && history[index].timestamp < end) total += history[index++].change
    return { date: date.getTime(), total, target: goal?.amount }
  })
}

export function getComparisonGraph(tallies: Tally[], events: TallyEvent[], days: number, now: number) {
  const eventsByTally = new Map(tallies.map(tally => [tally.id, [] as TallyEvent[]]))
  for (const event of events) eventsByTally.get(event.tallyId)?.push(event)

  const lines = tallies.map(tally => getGoalGraph(tally, eventsByTally.get(tally.id) ?? [], days, now))
  return lines[0]?.map(({ date }, day) => ({
    date,
    values: lines.map(line => line[day]),
  })) ?? []
}
