import { useMemo, useState } from 'react'
import { ArrowDown, ArrowDownRight, ArrowRight, ArrowUp, ArrowUpRight, CalendarDays, ChevronsUpDown, Download, RefreshCw, SlidersHorizontal, X } from 'lucide-react'
import { useStore } from '../store'
import { Ago, Menu, Segmented } from '../ui'
import { change, countryName, dayOf, NO_FILTERS, number, pageName, PRESETS, rangeOf, rangeText, report, REPORTS, showDay, before } from './data'
import { download, fileName } from './files'
import { PAGES } from './nav'
import { useAnalytics } from './useAnalytics'

/* ---- The top of every page: title, dates, comparison, filters, refresh, export ---- */

function DateRangeSelector() {
  const { range, setView } = useAnalytics()
  const [open, setOpen] = useState(range.preset === 'custom')
  const custom = open || range.preset === 'custom'
  const today = rangeOf().to
  const set = (part) => (e) => { if (e.target.value) setView({ preset: 'custom', from: range.from, to: range.to, [part]: e.target.value }) }
  return (
    <>
      <Segmented
        label="Dates" value={custom ? 'custom' : range.preset}
        options={[...Object.entries(PRESETS).map(([days, label]) => [Number(days), label]), ['custom', 'Custom']]}
        onChange={(v) => { setOpen(v === 'custom'); if (v !== 'custom') setView({ preset: v }) }}
      />
      {custom ? (
        <div className="an-dates">
          <input type="date" aria-label="From" value={range.from} max={range.to} onChange={set('from')} /><span aria-hidden>to</span>
          <input type="date" aria-label="To" value={range.to} min={range.from} max={today} onChange={set('to')} />
        </div>
      ) : null}
    </>
  )
}

function useChoices() {
  const { model } = useAnalytics()
  return useMemo(() => {
    const of = (key) => [...new Set(model.visits.map(key).filter(Boolean))].sort()
    return { device: of((v) => v.device).map((d) => [d, d]), source: of((v) => v.source).map((d) => [d, d]), country: of((v) => v.country).map((c) => [c, countryName(c)]).sort((a, b) => a[1].localeCompare(b[1])), visitor: [['new', 'New'], ['returning', 'Returning']] }
  }, [model])
}
const FILTERS = { device: 'Device', source: 'Source', country: 'Country', visitor: 'Visitors' }

function FilterPanel() {
  const { filters, setView } = useAnalytics()
  const choices = useChoices()
  return (
    <div className="an-filters">
      {Object.entries(FILTERS).map(([key, label]) => (choices[key].length ? (
        <label key={key}>{label}
          <select value={filters[key]} onChange={(e) => setView({ filters: { ...filters, [key]: e.target.value } })}>
            <option value="">All</option>
            {choices[key].map(([v, text]) => <option key={v} value={v}>{text}</option>)}
          </select>
        </label>
      ) : null))}
    </div>
  )
}

/** kinds: report names from data.js. The file holds the same rows and filters as the screen. */
export function ExportMenu({ kinds }) {
  const { now, prev, range, model } = useAnalytics()
  const { toast } = useStore()
  const usable = kinds.filter((k) => !REPORTS[k].needs || model.has[REPORTS[k].needs])
  const save = (kind) => {
    const r = report(kind, now, prev)
    download(fileName(r.title, range), r)
    toast(`${r.title} exported, ${r.rows.length} ${r.rows.length === 1 ? 'row' : 'rows'}`)
  }
  return (
    <Menu label="Export" className="btn" trigger={<><Download aria-hidden />Export</>}>
      <p className="menu-note">CSV, {rangeText(range)}</p>
      {usable.map((k) => <button key={k} type="button" onClick={() => save(k)}>{REPORTS[k].title}</button>)}
    </Menu>
  )
}

/** The frame of a page. `live` pages have no dates or filters: they are always about now. */
export function PageFrame({ id, sub, exports, live, children }) {
  const { model, range, prev, compare, filters, setView, refresh, refreshing, updated } = useAnalytics()
  const [open, setOpen] = useState(false)
  const page = PAGES.find((p) => p.id === id)
  const active = Object.entries(filters).filter(([, v]) => v)
  const missing = compare && !prev && !live && model.first
  return (
    <>
      <header className="page-head an-head">
        <div><h1 tabIndex={-1}>{page.title ?? page.label}</h1><p>{sub}</p></div>
        <div className="actions">
          <span className="an-updated">Updated <Ago key={updated} at={new Date(updated).toISOString()} /></span>
          <button type="button" className="icon-btn" aria-label="Refresh" disabled={refreshing} data-spin={refreshing || undefined} onClick={refresh}><RefreshCw /></button>
          {exports ? <ExportMenu kinds={exports} /> : null}
        </div>
      </header>
      {live ? null : (
        <div className="an-bar">
          <div className="an-bar-row">
            <DateRangeSelector />
            {range.preset === 'custom' ? <span className="push" /> : <span className="an-range"><CalendarDays aria-hidden />{rangeText(range)}</span>}
            <label className="switch an-compare"><input type="checkbox" role="switch" checked={compare} onChange={(e) => setView({ compare: e.target.checked })} /><span>Compare</span></label>
            <button type="button" className="btn" aria-expanded={open} onClick={() => setOpen(!open)}><SlidersHorizontal aria-hidden />Filters{active.length ? ` (${active.length})` : ''}</button>
          </div>
          {open ? <FilterPanel /> : null}
          {active.length ? (
            <ul className="an-chips" aria-label="Filters in use">
              {active.map(([key, v]) => <li key={key}><button type="button" onClick={() => setView({ filters: { ...filters, [key]: '' } })}>{FILTERS[key]}: {key === 'country' ? countryName(v) : v}<X aria-hidden /><span className="sr-only">, remove</span></button></li>)}
              <li><button type="button" className="link" onClick={() => setView({ filters: NO_FILTERS })}>Clear all</button></li>
            </ul>
          ) : null}
          {missing ? <p className="an-note">No comparison: visits before {showDay(before(range).from, { month: 'long', day: 'numeric' })} are not available, and part of a period would mislead.</p> : null}
        </div>
      )}
      {model.first || live ? children : <EmptyState title="No visits recorded yet">When someone opens your site, their visit appears here within a minute.</EmptyState>}
    </>
  )
}

/* ---- States ---- */

export const EmptyState = ({ title, children }) => <div className="empty"><strong>{title}</strong>{children ? <p>{children}</p> : null}</div>
export const Quiet = ({ children = 'No visits in this period.' }) => <p className="an-quiet">{children}</p>
/** For figures the site does not record yet. Says so, instead of showing zero. */
export function NotRecorded({ what, children }) {
  return <div className="an-missing"><svg viewBox="0 0 120 40" aria-hidden><path d="M0 30h18l8-14 10 20 10-26 9 20h12" /><path d="M72 30h48" strokeDasharray="3 5" /></svg><strong>{what} not recorded yet</strong><p>{children ?? 'Your site starts recording this once the tracking update is in place. Earlier visits stay blank.'}</p></div>
}

/* ---- Figures ---- */

/** `now` against `then`. Direction is an arrow and a word, never only a shade. */
export function Change({ now, then, days, lowerIsBetter }) {
  const by = change(now, then)
  if (then === null || then === undefined) return null
  if (by === null) return <span className="an-change">None before</span>
  const n = Math.round(by)
  const Icon = n > 0 ? ArrowUpRight : n < 0 ? ArrowDownRight : ArrowRight
  return <span className="an-change" data-good={n !== 0 && (n > 0) !== Boolean(lowerIsBetter) ? '' : undefined} title={`${number(then)} in the ${days ? `${days} days` : 'period'} before`}><Icon aria-hidden />{n === 0 ? 'No change' : `${Math.abs(n).toLocaleString('en-CA')}%`}<span className="sr-only">{n > 0 ? ' more' : n < 0 ? ' less' : ''} than the period before</span></span>
}

/** One figure. Give it onPick to make it choose what a chart shows. */
export function MetricCard({ label, value, now, then, note, lowerIsBetter, picked, onPick }) {
  const inside = <><span className="an-label">{label}</span><strong>{value}</strong><span className="an-under">{then === undefined ? null : <Change now={now} then={then} lowerIsBetter={lowerIsBetter} />}{note ? <span>{note}</span> : null}</span></>
  return onPick ? <button type="button" className="an-metric" aria-pressed={picked} onClick={onPick}>{inside}</button> : <div className="an-metric">{inside}</div>
}
export const Metrics = ({ children, className = '' }) => <div className={`an-metrics ${className}`}>{children}</div>

/* ---- Lists and tables ---- */

/** Bars behind names, largest first. Each item: { name, count, share, was?, change? }. */
export function RankingTable({ items, label, name = (x) => x.name, most = 8, picked, onPick, unit = 'visits', empty }) {
  const [all, setAll] = useState(false)
  if (!items.length) return <Quiet>{empty}</Quiet>
  const top = Math.max(...items.map((x) => x.count))
  const shown = all ? items : items.slice(0, most)
  return (
    <>
      <ol className="an-rank" aria-label={label}>
        {shown.map((x) => {
          const inside = <><i style={{ width: `${(x.count / top) * 100}%` }} /><span className="name">{name(x)}</span><span className="n">{number(x.count)}<span className="sr-only"> {unit}</span></span><span className="pct">{x.share < 1 ? '<1' : Math.round(x.share)}%</span></>
          return <li key={x.name} title={x.was === null || x.was === undefined ? undefined : `${number(x.was)} in the period before`}>{onPick && !x.other ? <button type="button" aria-pressed={picked === x.name} onClick={() => onPick(x.name)}>{inside}</button> : <div>{inside}</div>}</li>
        })}
      </ol>
      {items.length > most ? <button type="button" className="link an-more" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${items.length}`}</button> : null}
    </>
  )
}

/** columns: [{ key, label, format?, text? }]. The first column names the row. */
export function AnalyticsDataTable({ columns, rows, caption, start, picked, idKey = columns[0].key, onPick, most = 12, nameOf }) {
  const [sort, setSort] = useState(start ?? { key: columns[1].key, down: true })
  const [all, setAll] = useState(false)
  const list = useMemo(() => {
    const by = columns.some((c) => c.key === sort.key) ? sort : { key: columns[1].key, down: true }
    /* Missing values stay at the end whichever way it is sorted. */
    return [...rows].sort((a, b) => { const [x, y] = [a[by.key], b[by.key]]; if (x === null || y === null) return (x === null) - (y === null); return (typeof x === 'string' ? x.localeCompare(y) : x - y) * (by.down ? -1 : 1) })
  }, [rows, sort, columns])
  if (!rows.length) return <Quiet />
  return (
    <>
      <div className="an-table" tabIndex={0} role="region" aria-label={caption}>
        <table>
          <caption className="sr-only">{caption}</caption>
          <thead><tr>{columns.map((c) => {
            const on = sort.key === c.key
            const Icon = on ? (sort.down ? ArrowDown : ArrowUp) : ChevronsUpDown
            return <th key={c.key} scope="col" aria-sort={on ? (sort.down ? 'descending' : 'ascending') : undefined}><button type="button" onClick={() => setSort({ key: c.key, down: on ? !sort.down : c !== columns[0] })}>{c.shown ?? c.label}<Icon aria-hidden /></button></th>
          })}</tr></thead>
          <tbody>{(all ? list : list.slice(0, most)).map((r) => (
            <tr key={r[idKey]} data-picked={picked === r[idKey] || undefined}>{columns.map((c, i) => {
              const text = i === 0 && nameOf ? nameOf(r) : c.format ? c.format(r[c.key]) : r[c.key]
              return i ? <td key={c.key}>{text}</td> : <th key={c.key} scope="row">{onPick ? <button type="button" className="link" onClick={() => onPick(r[idKey])}>{text}</button> : text}</th>
            })}</tr>
          ))}</tbody>
        </table>
      </div>
      {rows.length > most ? <button type="button" className="link an-more" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${rows.length}`}</button> : null}
    </>
  )
}
/** The table behind an export, on the page. */
export function ReportTable({ kind, without = [], ...rest }) {
  const { now, prev } = useAnalytics()
  const { title, columns, rows } = useMemo(() => report(kind, now, prev), [kind, now, prev])
  return <AnalyticsDataTable caption={title} columns={columns.filter((c) => !without.includes(c.key))} rows={rows} {...rest} />
}

/** Newest first. items: [{ id, at, title, detail, kind }]. */
export function EventTimeline({ items, empty = 'Nothing in this period.', days = true }) {
  if (!items.length) return <Quiet>{empty}</Quiet>
  return (
    <ol className="an-log">
      {items.map((e, i) => {
        const day = dayOf(e.at)
        return (
          <li key={e.id} data-kind={e.kind}>
            {days && (i === 0 || dayOf(items[i - 1].at) !== day) ? <h3>{showDay(day, { weekday: 'long', month: 'short', day: 'numeric' })}</h3> : null}
            <div><time dateTime={new Date(e.at).toISOString()}>{new Date(e.at).toLocaleTimeString('en-CA', { hour: 'numeric', minute: '2-digit' })}</time><i aria-hidden /><p><strong>{e.title}</strong><span>{e.detail}</span></p></div>
          </li>
        )
      })}
    </ol>
  )
}
export const PageLabel = ({ path }) => <>{pageName(path)}{path === '/' ? null : <small> {path}</small>}</>
