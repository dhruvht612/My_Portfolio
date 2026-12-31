import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

const day = (iso, opts = { month: 'short', day: 'numeric' }) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-CA', opts)

function Tip({ active, payload, label, unit }) {
  if (!active || !payload?.length) return null
  return <div className="chart-tip"><strong>{payload[0].payload.count} {unit}</strong><span>{day(label, { weekday: 'short', month: 'short', day: 'numeric' })}</span>{payload[0].payload.before === undefined ? null : <span>{payload[0].payload.before} in the period before</span>}</div>
}

/** previous: the same number of days just before `views`, drawn as a dashed line. */
export default function TrafficChart({ views, previous, unit = 'visits', height = 220 }) {
  const total = views.reduce((n, d) => n + d.count, 0)
  return (
    <figure className="chart">
      <div role="img" aria-label={`${unit[0].toUpperCase()}${unit.slice(1)} per day over ${views.length} days, ${total} in total. Open the table below for daily numbers.`}>
        <ResponsiveContainer width="100%" height={height}>
          <AreaChart data={previous ? views.map((v, i) => ({ ...v, before: previous[i].count })) : views} margin={{ top: 8, right: 24, bottom: 0, left: -18 }} accessibilityLayer={false}>
            <defs>
              <linearGradient id="visits" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="var(--accent)" stopOpacity="0.16" /><stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis dataKey="day" tickFormatter={(d) => day(d)} tickLine={false} axisLine={false} minTickGap={48} tick={{ fill: 'var(--muted)', fontSize: 12 }} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} tickCount={4} tick={{ fill: 'var(--muted)', fontSize: 12 }} />
            <Tooltip content={<Tip unit={unit} />} cursor={{ stroke: 'var(--line-strong)' }} isAnimationActive={false} />
            {previous ? <Area type="linear" dataKey="before" stroke="var(--data-past)" strokeWidth={1.5} strokeDasharray="4 4" fill="none" isAnimationActive={false} activeDot={false} /> : null}
            <Area type="linear" dataKey="count" stroke="var(--accent)" strokeWidth={2} fill="url(#visits)" isAnimationActive={false} activeDot={{ r: 4, fill: 'var(--accent)', stroke: 'var(--surface)', strokeWidth: 2 }} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <details className="data-table">
        <summary>View as table</summary>
        <div><table><thead><tr><th scope="col">Day</th><th scope="col">{unit[0].toUpperCase() + unit.slice(1)}</th>{previous ? <th scope="col">Period before</th> : null}</tr></thead><tbody>{views.map((v, i) => <tr key={v.day}><td>{day(v.day)}</td><td>{v.count}</td>{previous ? <td>{previous[i].count}</td> : null}</tr>)}</tbody></table></div>
      </details>
    </figure>
  )
}
