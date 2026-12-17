import { lazy, Suspense, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { CaretDown } from '@phosphor-icons/react'
import type { Tally, TallyEvent } from '@/lib/account-data'
import { getComparisonGraph, getGoal, GOAL_DIRECTIONS, GOAL_PERIODS, type GoalPeriod } from '@/lib/goals'

const goalPeriodLabels: Record<GoalPeriod, string> = {
  lifetime: 'Lifetime',
  daily: 'Daily',
  weekly: 'Weekly (starts Monday)',
  monthly: 'Monthly',
}

type GoalFields = Pick<Tally, 'goal' | 'goalPeriod' | 'goalDirection'>
const selectClass = 'h-9 w-full rounded-md border border-input bg-background px-2 text-sm text-foreground focus-visible:outline-ring'
const GoalChart = lazy(() => import('@/components/GoalChart'))

export function TallyGoalEditor({ tally, onSave }: { tally: Tally; onSave: (fields: GoalFields) => void }) {
  const [open, setOpen] = useState(false)
  const goal = getGoal(tally)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className="w-full max-w-60">
          {goal ? `Goal: ${goal.direction === 'at-least' ? '≥' : '≤'} ${goal.amount} · ${goal.period}` : 'Set goal'}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Goal for {tally.title}</DialogTitle>
          <DialogDescription>Daily, weekly, and monthly goals count history entries within each calendar period.</DialogDescription>
        </DialogHeader>
        {open && (
          <form className="space-y-4" onSubmit={event => {
            event.preventDefault()
            const data = new FormData(event.currentTarget)
            const amount = Number(data.get('amount'))
            const period = GOAL_PERIODS.find(value => value === data.get('period'))
            const direction = GOAL_DIRECTIONS.find(value => value === data.get('direction'))
            if (!Number.isSafeInteger(amount) || amount < 0 || !period || !direction) {
              const input = event.currentTarget.querySelector('input')
              input?.setCustomValidity('Enter a nonnegative whole number and choose a period and direction.')
              input?.reportValidity()
              return
            }
            onSave({ goal: amount, goalPeriod: period, goalDirection: direction })
            setOpen(false)
          }}>
            <label className="block space-y-1 text-sm font-medium">
              <span>Amount</span>
              <Input name="amount" type="number" min={0} max={Number.MAX_SAFE_INTEGER} step={1} required defaultValue={goal?.amount}
                onChange={event => event.currentTarget.setCustomValidity('')} />
            </label>
            <label className="block space-y-1 text-sm font-medium">
              <span>Timespan</span>
              <select name="period" className={selectClass} defaultValue={goal?.period ?? 'daily'}>
                {GOAL_PERIODS.map(period => <option key={period} value={period}>{goalPeriodLabels[period]}</option>)}
              </select>
            </label>
            <label className="block space-y-1 text-sm font-medium">
              <span>Direction</span>
              <select name="direction" className={selectClass} defaultValue={goal?.direction ?? 'at-least'}>
                <option value="at-least">At least (reach or go over)</option>
                <option value="at-most">At most (stay at or under)</option>
              </select>
            </label>
            <div className="flex flex-wrap justify-end gap-2">
              {goal && <Button type="button" variant="outline" onClick={() => {
                onSave({ goal: undefined, goalPeriod: undefined, goalDirection: undefined })
                setOpen(false)
              }}>Remove goal</Button>}
              <Button type="submit">Save goal</Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}

export function TallyGraph({ tallies, events, now, onClose }: {
  tallies: Tally[]
  events: TallyEvent[]
  now: number
  onClose: () => void
}) {
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(() => new Set())
  const [days, setDays] = useState(30)
  const series = useMemo(() => tallies.flatMap((tally, index) => hiddenIds.has(tally.id) ? [] : [{
    tally,
    goal: getGoal(tally),
    color: `oklch(0.65 0.19 ${(250 + index * 137.508) % 360})`,
  }]), [tallies, hiddenIds])
  const data = useMemo(() => getComparisonGraph(series.map(item => item.tally), events, days, now), [series, events, days, now])
  const latest = data[data.length - 1]

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose() }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Tally graph</DialogTitle>
          <DialogDescription>Compare tally history and goals across tiles.</DialogDescription>
        </DialogHeader>
        {tallies.length > 0 ? (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div className="min-w-0 space-y-1 text-sm font-medium">
                <span id="graph-tiles-label" className="block">Tiles</span>
                <DropdownMenu modal={false}>
                  <DropdownMenuTrigger asChild>
                    <Button type="button" variant="outline" className="w-full justify-between" aria-labelledby="graph-tiles-label graph-tiles-selection">
                      <span id="graph-tiles-selection">{series.length === tallies.length ? 'All tiles' : `${series.length} selected`}</span>
                      <CaretDown />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="max-h-[45dvh] w-[var(--radix-dropdown-menu-trigger-width)] overflow-y-auto">
                    {tallies.map(tally => (
                      <DropdownMenuCheckboxItem key={tally.id} checked={!hiddenIds.has(tally.id)}
                        onSelect={event => event.preventDefault()} className="break-all"
                        onCheckedChange={checked => setHiddenIds(current => {
                          const next = new Set(current)
                          if (checked) next.delete(tally.id)
                          else next.add(tally.id)
                          return next
                        })}>
                        {tally.title}
                      </DropdownMenuCheckboxItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              <label className="block space-y-1 text-sm font-medium">
                <span>Date range</span>
                <select className={selectClass} value={days} onChange={event => setDays(Number(event.target.value))}>
                  {[7, 30, 90, 365].map(range => <option key={range} value={range}>Last {range} days</option>)}
                </select>
              </label>
            </div>
            {series.length === 0 ? <p role="status" className="text-sm text-muted-foreground">Select at least one tile to show its graph.</p> : (
              <>
                <p className="text-sm text-muted-foreground">Solid lines show tally totals. Dotted lines show goals. Recurring totals reset each period.</p>
                <ul aria-label="Graph legend" className="flex max-h-32 flex-wrap gap-x-4 gap-y-2 overflow-y-auto text-sm">
                  {series.map(({ tally, color, goal }, index) => (
                    <li key={tally.id} className="flex min-w-0 items-start gap-2">
                      <span aria-hidden="true" className="mt-2 w-5 shrink-0 border-t-2" style={{ borderColor: color }} />
                      <span className="break-all">
                        <span className="font-medium">{tally.title}: {latest?.values[index].total}</span>
                        {goal && <span className="text-muted-foreground"> · {goal.period} goal {goal.direction === 'at-least' ? '≥' : '≤'} {goal.amount}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="h-56 w-full min-w-0 sm:h-72">
                  <Suspense fallback={<p role="status" className="text-sm text-muted-foreground">Loading graph…</p>}>
                    <GoalChart data={data} series={series} />
                  </Suspense>
                </div>
              </>
            )}
          </>
        ) : <p className="text-sm text-muted-foreground">Create a tile to see its tally graph.</p>}
      </DialogContent>
    </Dialog>
  )
}
