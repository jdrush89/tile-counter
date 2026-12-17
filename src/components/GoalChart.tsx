import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Tally } from '@/lib/account-data'
import type { getComparisonGraph, getGoal } from '@/lib/goals'

const shortDate = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' })
const longDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })

export default function GoalChart({ data, series }: {
  data: ReturnType<typeof getComparisonGraph>
  series: { tally: Tally; color: string; goal: ReturnType<typeof getGoal> }[]
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 8, right: 16, bottom: 4, left: 0 }} accessibilityLayer>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="date" tickFormatter={date => shortDate.format(date)} minTickGap={24} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} />
        <YAxis width={48} allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} />
        <Tooltip labelFormatter={date => longDate.format(Number(date))}
          contentStyle={{ backgroundColor: 'var(--popover)', color: 'var(--popover-foreground)', borderColor: 'var(--border)' }}
          labelStyle={{ color: 'var(--popover-foreground)' }} />
        {series.map(({ tally, color }, index) => (
          <Line key={`${tally.id}-tally`} dataKey={`values[${index}].total`} name={tally.title}
            stroke={color} strokeWidth={2} dot={false} isAnimationActive={false} />
        ))}
        {series.map(({ tally, color, goal }, index) => goal && (
          <Line key={`${tally.id}-goal`} dataKey={`values[${index}].target`} name={`${tally.title} goal`}
            stroke={color} strokeWidth={2} strokeDasharray="2 5" strokeLinecap="round" dot={false} isAnimationActive={false} />
        ))}
      </LineChart>
    </ResponsiveContainer>
  )
}
