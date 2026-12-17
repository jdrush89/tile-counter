import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { getGoalGraph } from '@/lib/goals'

const shortDate = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' })
const longDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })

export default function GoalChart({ data, hasGoal }: { data: ReturnType<typeof getGoalGraph>; hasGoal: boolean }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 8, right: 16, bottom: 4, left: 0 }} accessibilityLayer>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="date" tickFormatter={date => shortDate.format(date)} minTickGap={24} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} />
        <YAxis width={48} allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} />
        <Tooltip labelFormatter={date => longDate.format(Number(date))}
          contentStyle={{ backgroundColor: 'var(--popover)', color: 'var(--popover-foreground)', borderColor: 'var(--border)' }}
          labelStyle={{ color: 'var(--popover-foreground)' }} />
        <Line dataKey="total" name="Tally" stroke="var(--primary)" strokeWidth={2} dot={false} isAnimationActive={false} />
        {hasGoal && <Line dataKey="target" name="Goal" stroke="var(--muted-foreground)" strokeWidth={2} strokeDasharray="2 5" strokeLinecap="round" dot={false} isAnimationActive={false} />}
      </LineChart>
    </ResponsiveContainer>
  )
}
