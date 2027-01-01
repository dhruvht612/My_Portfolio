import { useMemo, useState } from 'react'
import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useWidth } from '../useWidth'
import { change, countryName, keyText, MEASURES, number, percent, showDay } from './data'
import { COLS, ROWS, TINY } from './worldDots'

/* One ink. Series are told apart by solid against dashed, by lightness and by name, never by hue. */

const SHORT = { day: { month: 'short', day: 'numeric' }, week: { month: 'short', day: 'numeric' }, month: { month: 'short' } }

function TrendTip({ active, payload, grain, unit, names }) {
  const d = active && payload?.[0]?.payload
  if (!d) return null
  const by = d.then === undefined ? null : change(d.now, d.then)
  return (
    <div className="chart-tip">
      <strong>{number(d.now)} {names ? names[0] : unit}</strong>
      <span>{keyText(d.key, grain)}{d.part ? ', not a full one' : ''}</span>
      {d.then === undefined ? null : <span>{number(d.then)} {names ? names[1] : `on ${showDay(d.thenKey, SHORT.day)}`}{by === null || names ? '' : ` (${by > 0 ? '+' : ''}${Math.round(by)}%)`}</span>}
    </div>
  )
}

/** Over time, with the period before (or another subject, given `names`) as a dashed line. */
export function TrafficChart({ data, previous, measure = 'visits', grain = 'day', height = 300, names, onPick, picked }) {
  const rows = data.map((d, i) => ({ key: d.key, part: d.part, now: d[measure], then: previous?.[i]?.[measure], thenKey: previous?.[i]?.key }))
  const unit = MEASURES[measure].toLowerCase()
  return (
    <figure className="an-chart">
      <div role="img" aria-label={`${MEASURES[measure]} per ${grain}, ${data.length} ${grain}s. The same numbers are in the table view.`} data-pick={onPick ? '' : undefined}>
        <ResponsiveContainer width="100%" height={height}>
          <ComposedChart data={rows} margin={{ top: 10, right: 24, bottom: 0, left: -14 }} accessibilityLayer={false} onClick={onPick && ((e) => { if (e?.activeLabel) onPick(e.activeLabel) })}>
            <defs><linearGradient id="an-fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--ink)" stopOpacity="0.17" /><stop offset="1" stopColor="var(--ink)" stopOpacity="0" /></linearGradient></defs>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis dataKey="key" tickFormatter={(d) => showDay(d, SHORT[grain])} tickLine={false} axisLine={false} minTickGap={44} tick={{ fill: 'var(--muted)', fontSize: 12 }} dy={4} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} tickCount={5} tick={{ fill: 'var(--muted)', fontSize: 12 }} />
            <Tooltip content={<TrendTip grain={grain} unit={unit} names={names} />} cursor={{ stroke: 'var(--line-strong)' }} isAnimationActive={false} />
            {picked ? <ReferenceLine x={picked} stroke="var(--ink)" strokeDasharray="2 3" /> : null}
            {previous ? <Line type="linear" dataKey="then" stroke="var(--data-past)" strokeWidth={1.5} strokeDasharray="4 4" dot={false} activeDot={false} isAnimationActive={false} /> : null}
            <Area type="linear" dataKey="now" stroke="var(--ink)" strokeWidth={2} fill="url(#an-fade)" isAnimationActive={false} dot={rows.length === 1} activeDot={{ r: 4, fill: 'var(--ink)', stroke: 'var(--surface)', strokeWidth: 2 }} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      {previous ? <figcaption className="an-legend"><span><i />{names?.[0] ?? 'This period'}</span><span><i className="dashed" />{names?.[1] ?? 'Period before'}</span></figcaption> : null}
    </figure>
  )
}

/** Columns. items: [{ key, label, value, parts? }]. parts stack from the bottom: [{ name, value }], darkest first. */
export function Columns({ items, label, unit = 'visits', height = 150, every = 1, onPick, picked, parts }) {
  const [hot, setHot] = useState(null)
  const top = Math.max(1, ...items.map((x) => x.value))
  const at = hot === null ? null : items[hot]
  return (
    <figure className="an-cols" onPointerLeave={() => setHot(null)}>
      {parts ? <figcaption className="an-legend">{parts.map((p, i) => <span key={p}><i className="box" data-tone={i} />{p}</span>)}</figcaption> : null}
      <div className="plot" style={{ height }} role={onPick ? 'group' : 'img'} aria-label={onPick ? label : `${label}. ${items.map((x) => `${x.label}: ${x.value}`).join(', ')}`}>
        <span className="top" aria-hidden>{number(top)}</span>
        {items.map((x, i) => {
          const Tag = onPick ? 'button' : 'span'
          return (
            <Tag key={x.key} {...(onPick ? { type: 'button', 'aria-pressed': picked === x.key, 'aria-label': `${x.label}, ${x.value} ${unit}`, onClick: () => onPick(x.key), onFocus: () => setHot(i), onBlur: () => setHot(null) } : {})} className="col" onPointerEnter={() => setHot(i)}>
              <span className="bar" style={{ height: `${(x.value / top) * 100}%` }}>{x.parts?.map((p, n) => (p.value ? <i key={p.name} data-tone={n} style={{ flexGrow: p.value }} /> : null))}</span>
            </Tag>
          )
        })}
        {at ? <div className="chart-tip" style={{ left: `clamp(70px, ${((hot + 0.5) / items.length) * 100}%, calc(100% - 70px))` }} aria-hidden><strong>{number(at.value)} {unit}</strong><span>{at.label}</span>{at.parts?.map((p) => <span key={p.name}>{p.name}: {number(p.value)}</span>)}</div> : null}
      </div>
      <div className="axis" data-edge={items.length > 8 || undefined} aria-hidden>{items.map((x, i) => <span key={x.key}>{i % every === 0 ? x.tick ?? x.label : ''}</span>)}</div>
    </figure>
  )
}

/** One bar cut into shares. Lightness and a fixed order tell the parts apart; each is named below. */
export function DistributionChart({ items, label, onPick, picked }) {
  return (
    <div className="an-split">
      <div className="strip" role="img" aria-label={`${label}: ${items.map((x) => `${x.name} ${percent(x.share)}`).join(', ')}`}>{items.map((x, i) => <i key={x.name} data-tone={Math.min(i, 5)} data-off={(picked && picked !== x.name) || undefined} style={{ flexGrow: x.count }} title={`${x.name}: ${number(x.count)}`} />)}</div>
      <ul>{items.map((x, i) => {
        const inside = <><i className="box" data-tone={Math.min(i, 5)} aria-hidden /><span>{x.name}</span><strong>{percent(x.share)}</strong></>
        return <li key={x.name}>{onPick ? <button type="button" aria-pressed={picked === x.name} onClick={() => onPick(x.name)}>{inside}</button> : <div>{inside}</div>}</li>
      })}</ul>
    </div>
  )
}

export function Spark({ values, top = Math.max(1, ...values), label }) {
  const points = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * 100},${29 - (v / top) * 27}`).join(' ')
  return <svg className="an-spark" viewBox="0 0 100 30" preserveAspectRatio="none" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}><polygon points={`0,30 ${points} 100,30`} /><polyline points={points} /></svg>
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const hour = (h) => new Date(2026, 0, 1, h).toLocaleTimeString('en-CA', { hour: 'numeric' })
/** Weekday by hour. The size of each dot is the number of visits. */
export function Clock({ grid }) {
  const [hot, setHot] = useState(null)
  const top = Math.max(1, ...grid.flat())
  const best = grid.flatMap((r, d) => r.map((n, h) => [n, d, h])).sort((a, b) => b[0] - a[0])[0]
  const [n, d, h] = hot ?? best
  return (
    <figure className="an-clock" onPointerLeave={() => setHot(null)}>
      <figcaption aria-live="off">{hot ? null : 'Busiest: '}<strong>{DAYS[d]}, {hour(h)}</strong> {number(n)} {n === 1 ? 'visit' : 'visits'}</figcaption>
      <svg viewBox="0 0 620 184" role="img" aria-label={`Visits by weekday and hour. Busiest is ${DAYS[best[1]]} at ${hour(best[2])}, with ${best[0]}.`}>
        {grid.map((row, y) => <text key={DAYS[y]} x="0" y={y * 23 + 16}>{DAYS[y].slice(0, 3)}</text>)}
        {[0, 6, 12, 18].map((x) => <text key={x} x={x * 24 + 50} y="181" textAnchor="middle">{hour(x)}</text>)}
        {grid.map((row, y) => row.map((v, x) => (
          <g key={`${y}-${x}`} onPointerEnter={() => setHot([v, y, x])}>
            <rect x={x * 24 + 38} y={y * 23} width="24" height="23" fill="transparent" />
            <circle cx={x * 24 + 50} cy={y * 23 + 11.5} r={v ? 2 + Math.sqrt(v / top) * 8.2 : 1.3} data-none={v ? undefined : ''} data-hot={hot && hot[1] === y && hot[2] === x ? '' : undefined} />
          </g>
        )))}
      </svg>
    </figure>
  )
}

/* ---- Map ---- */

const LAND = (() => {
  const land = new Map()
  const add = (code, x, y) => { if (!land.has(code)) land.set(code, []); land.get(code).push([x, y]) }
  ROWS.forEach((row, y) => row.split(' ').filter(Boolean).forEach((run) => { const [x, n, code] = run.split(':'); for (let i = 0; i < n; i++) add(code, Number(x) + i, y) }))
  for (const [code, [x, y]] of Object.entries(TINY)) if (!land.has(code)) add(code, x, y)
  return [...land].map(([code, cells]) => ({ code, cells, d: cells.map(([x, y]) => `M${x + 0.5} ${y + 0.5}h0`).join('') }))
})()
const H = ROWS.length
/* Far islands and Alaska would shrink the zoom, so it frames the middle 90% of a country's dots. */
function frame(code) {
  const cells = LAND.find((l) => l.code === code)?.cells
  if (!cells) return 'none'
  const mid = (i) => { const s = cells.map((c) => c[i]).sort((a, b) => a - b); return [s[Math.floor(s.length * 0.05)], s[Math.ceil(s.length * 0.95) - 1] + 1] }
  const [[x0, x1], [y0, y1]] = [mid(0), mid(1)]
  const k = Math.min(4.5, Math.max(1, Math.min(COLS / (x1 - x0 + 16), H / (y1 - y0 + 10))))
  const keep = (at, size) => Math.min(0, Math.max(size - size * k, at))
  return `translate(${keep(COLS / 2 - ((x0 + x1) / 2) * k, COLS)}px, ${keep(H / 2 - ((y0 + y1) / 2) * k, H)}px) scale(${k})`
}

/** visits: Map of country code to { count, share, ... }. Choosing a country zooms to it. */
export function GeographicMap({ visits, picked, onPick }) {
  const [box, width] = useWidth()
  const [tip, setTip] = useState(null)
  const top = Math.max(1, ...[...visits.values()].map((v) => v.count))
  const transform = useMemo(() => frame(picked), [picked])
  const hot = tip && visits.get(tip.code)
  const move = (e, code) => { const r = box.current.getBoundingClientRect(); setTip({ code, x: e.clientX - r.left, y: e.clientY - r.top }) }
  return (
    <div className="an-map" ref={box} onPointerLeave={() => setTip(null)}>
      <svg viewBox={`0 0 ${COLS} ${H}`} role="img" aria-label={`Map of visits by country. ${[...visits.values()].slice(0, 5).map((v) => `${v.title} ${v.count}`).join(', ')}. The list beside it holds the same numbers.`}>
        <g style={{ transform }}>
          {LAND.map(({ code, d }) => {
            const v = visits.get(code)
            return (
              <g key={code} data-code={code} data-visits={v ? '' : undefined} data-picked={picked === code ? '' : undefined} data-dim={picked && picked !== code ? '' : undefined} onPointerMove={(e) => move(e, code)} onClick={() => onPick(v && picked !== code ? code : null)}>
                <path d={d} className="hit" /><path d={d} className="dot" style={v ? { stroke: `color-mix(in srgb, var(--ink) ${Math.round(34 + Math.sqrt(v.count / top) * 66)}%, var(--track))` } : undefined} />
              </g>
            )
          })}
        </g>
      </svg>
      {tip ? <div className="chart-tip" style={{ left: Math.min(Math.max(tip.x, 80), width - 80), top: tip.y }} aria-hidden><strong>{countryName(tip.code)}</strong><span>{hot ? `${number(hot.count)} visits, ${percent(hot.share)}` : 'No visits'}</span></div> : null}
    </div>
  )
}
