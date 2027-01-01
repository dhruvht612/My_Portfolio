import { useMemo, useState } from 'react'
import { Download, Save, Trash2 } from 'lucide-react'
import { useStore } from '../store'
import { Ago, Panel } from '../ui'
import { before, countryName, NO_FILTERS, PRESETS, rangeOf, rangeText, report, REPORTS, slice, sliceBefore } from './data'
import { download, fileName } from './files'
import { AnalyticsDataTable, NotRecorded, PageFrame, Quiet } from './parts'
import { useAnalytics } from './useAnalytics'

const filterText = (f) => Object.entries({ ...NO_FILTERS, ...f }).filter(([, v]) => v).map(([k, v]) => (k === 'country' ? countryName(v) : k === 'visitor' ? `${v} visitors` : v)).join(', ')

/* Saved reports and past downloads hold settings, never visitor data. Running one again counts afresh. */
export default function Reports() {
  const { model, now, prev, range, compare, filters, setView } = useAnalytics()
  const { prefs, setPref, toast } = useStore()
  const [kind, setKind] = useState('days')
  const [without, setWithout] = useState([])
  const [name, setName] = useState('')
  const saved = prefs.analyticsReports ?? []
  const past = prefs.analyticsDownloads ?? []
  const { title, columns, rows } = useMemo(() => report(kind, now, prev), [kind, now, prev])
  const kept = columns.filter((c, i) => i === 0 || !without.includes(c.key))
  const needs = REPORTS[kind].needs
  const blocked = needs && !model.has[needs]
  const setup = { kind, without, compare, filters, preset: range.preset, ...(range.preset === 'custom' ? { from: range.from, to: range.to } : {}) }

  const pick = (k) => { setKind(k); setWithout([]) }
  const save = (r, what) => {
    const file = fileName(r.name, what)
    download(file, what)
    setPref({ analyticsDownloads: [{ id: crypto.randomUUID(), at: new Date().toISOString(), file, rows: what.rows.length, setup: { ...r.setup, preset: 'custom', from: what.from, to: what.to }, name: r.name }, ...past].slice(0, 20) })
    toast(`${file} downloaded`)
  }
  /** Counts a stored report again from the visits loaded now, without changing what is on screen. */
  const run = (r) => {
    const dates = rangeOf(r.setup)
    const s = slice(model, dates, r.setup.filters)
    const out = report(r.setup.kind, s, r.setup.compare ? sliceBefore(model, dates, r.setup.filters) : null)
    save(r, { ...dates, rows: out.rows, columns: out.columns.filter((c, i) => i === 0 || !r.setup.without.includes(c.key)) })
  }
  const show = (r) => { const { kind: k, without: w, ...view } = r.setup; setKind(k); setWithout(w); setView(view); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const keep = (e) => {
    e.preventDefault()
    setPref({ analyticsReports: [{ id: crypto.randomUUID(), name: name.trim(), setup }, ...saved] })
    toast(`${name.trim()} saved`)
    setName('')
  }
  const forget = (r) => { setPref({ analyticsReports: saved.filter((x) => x.id !== r.id) }); toast(`${r.name} deleted`, () => setPref({ analyticsReports: saved })) }
  const describe = ({ setup: s }) => [REPORTS[s.kind]?.title, s.preset === 'custom' ? rangeText(rangeOf(s)) : `last ${PRESETS[s.preset] ?? '30 days'}`, filterText(s.filters), s.compare && 'compared'].filter(Boolean).join(', ')

  return (
    <PageFrame id="reports" sub="Choose what you need, check it, then download it">
      <div className="an-builder">
        <section className="an-kinds" aria-label="Report on">
          <h2>Report on</h2>
          {Object.entries(REPORTS).map(([k, r]) => <button key={k} type="button" aria-pressed={k === kind} onClick={() => pick(k)}>{r.title}{r.needs && !model.has[r.needs] ? <small>Not recorded yet</small> : null}</button>)}
        </section>
        <section className="panel an-sheet" aria-labelledby="an-sheet">
          <header>
            <div><h2 id="an-sheet">{title}</h2><p>{[rangeText(range), filterText(filters), prev && REPORTS[kind].compare && `compared with ${rangeText(before(range))}`].filter(Boolean).join('. ')}</p></div>
            <button type="button" className="btn primary" disabled={blocked || !rows.length} onClick={() => save({ name: title, setup }, { ...range, columns: kept, rows })}><Download aria-hidden />Download CSV</button>
          </header>
          {blocked ? <NotRecorded what={`${title} are`} /> : (
            <>
              <fieldset className="an-columns"><legend className="sr-only">Columns</legend>{columns.slice(1).map((c) => <label key={c.key}><input type="checkbox" checked={!without.includes(c.key)} onChange={(e) => setWithout(e.target.checked ? without.filter((x) => x !== c.key) : [...without, c.key])} />{c.label}</label>)}</fieldset>
              {kept.length > 1 ? <AnalyticsDataTable key={kind} caption={`${title} preview`} columns={kept} rows={rows} most={10} start={{ key: ['days', 'weeks', 'months'].includes(kind) ? 'key' : kept[1].key, down: true }} /> : <Quiet>Choose at least one column.</Quiet>}
              <p className="an-hint">The file has {rows.length} {rows.length === 1 ? 'row' : 'rows'}, with the dates and filters above.</p>
            </>
          )}
          <form className="an-save" onSubmit={keep}><label className="sr-only" htmlFor="an-name">Name this report</label><input id="an-name" type="text" required maxLength={60} pattern=".*\S.*" placeholder="Name this report to keep it" value={name} onChange={(e) => setName(e.target.value)} /><button type="submit" className="btn"><Save aria-hidden />Save report</button></form>
        </section>
      </div>
      <div className="an-duo">
        <Panel title="Saved reports" sub="“Last 30 days” always means the 30 days up to when you run it">
          {saved.length ? <ul className="an-saved">{saved.map((r) => <li key={r.id}><button type="button" className="what" onClick={() => show(r)}><strong>{r.name}</strong><span>{describe(r)}</span></button><button type="button" className="icon-btn" aria-label={`Download ${r.name}`} onClick={() => run(r)}><Download /></button><button type="button" className="icon-btn" aria-label={`Delete ${r.name}`} onClick={() => forget(r)}><Trash2 /></button></li>)}</ul> : <Quiet>Nothing saved yet. Set up a report above and give it a name.</Quiet>}
        </Panel>
        <Panel title="Downloads" sub="Kept in this browser, the last 20" action={past.length ? <button type="button" className="btn quiet small" onClick={() => { setPref({ analyticsDownloads: [] }); toast('Download history cleared', () => setPref({ analyticsDownloads: past })) }}>Clear</button> : null}>
          {past.length ? <ul className="an-saved">{past.map((r) => <li key={r.id}><div className="what"><strong>{r.name}</strong><span>{describe(r)}, {r.rows} {r.rows === 1 ? 'row' : 'rows'}</span></div><Ago at={r.at} /><button type="button" className="icon-btn" aria-label={`Download ${r.name} again`} onClick={() => run(r)}><Download /></button></li>)}</ul> : <Quiet>Reports you download from this page are listed here.</Quiet>}
        </Panel>
      </div>
    </PageFrame>
  )
}
