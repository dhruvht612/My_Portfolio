import { Fragment, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { NAV } from '../config'
import { addWidget, boardOf, layoutFor, nudge, PRESET_NAMES, reorder, STARTERS, WIDGETS } from '../layouts'
import { CHOICES, wordFor } from '../prefs'
import { useStore } from '../store'
import { Segmented } from '../ui'
import { useLayouts } from '../useLayouts'
import { Row, Section, Switch, Tile, Undo } from './controls'
import Mini from './Mini'
import { useLook } from './useLook'

const Side = ({ folded, both }) => <span className="st-side" data-folded={folded || undefined} data-both={both || undefined} aria-hidden><span>{[70, 55, 80, 60].map((w) => <span key={w}><i /><b style={{ width: `${w}%` }} /></span>)}</span><em /></span>

export function Sidebar() {
  const { prefs, setPref } = useLook()
  return (
    <Section id="sidebar" scope="browser" sub="Collapsed shows icons only and leaves more room for the page.">
      <Switch title="Collapse the sidebar now" note="Same as Ctrl B" checked={prefs.collapsed} onChange={(collapsed) => setPref({ collapsed })} />
      <h3>When the admin opens</h3>
      <div className="st-tiles three slim" role="group" aria-label={CHOICES.sidebarStart[0]}>
        {CHOICES.sidebarStart[1].map(([v, name]) => <Tile key={v} on={prefs.sidebarStart === v} name={name} onClick={() => setPref({ sidebarStart: v })}><Side folded={v === 'collapsed'} both={v === 'last'} /></Tile>)}
      </div>
    </Section>
  )
}

export function Opening() {
  const { prefs, setPref } = useLook()
  const page = prefs.landing === 'last' ? '/admin' : prefs.landing
  const folded = prefs.sidebarStart === 'last' ? prefs.collapsed : prefs.sidebarStart === 'collapsed'
  return (
    <Section id="opening" scope="browser" sub="What you see first when you sign in or open /admin.">
      <div className="st-split">
        <div>
          <Row title="Opening page" note={prefs.landing === 'last' ? 'Picks up on the page you were on' : 'Links straight to a page still open that page'}>
            <select aria-label="Opening page" value={prefs.landing} onChange={(e) => setPref({ landing: e.target.value })}>
              <option value="last">{wordFor('landing', 'last')}</option>
              {NAV.map((g) => <optgroup key={g.title} label={g.title}>{g.items.map((n) => <option key={n.to} value={n.to}>{n.label}</option>)}</optgroup>)}
            </select>
          </Row>
          <Row title="Dashboard layout" note="Which tab the dashboard shows first">
            <select aria-label="Opening dashboard layout" value={prefs.board} onChange={(e) => setPref({ board: e.target.value })}>{CHOICES.board[1].map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
          </Row>
        </div>
        <figure><Mini prefs={{ ...prefs, collapsed: folded }} page={page} /><figcaption>{prefs.landing === 'last' ? 'Your last page' : wordFor('landing', page)}, sidebar {folded ? 'collapsed' : 'expanded'}</figcaption></figure>
      </div>
    </Section>
  )
}

/** A layout drawn on the dashboard's 12 columns. */
function BoardMap({ board, names }) {
  const list = layoutFor(board, 'lg')
  return (
    <span className="st-board" data-names={names || undefined} aria-hidden>
      {list.map((o) => <i key={o.i} style={{ gridColumn: `${o.x + 1} / span ${o.w}`, gridRow: `${o.y + 1} / span ${o.h}` }}>{names ? WIDGETS[o.i].title : null}</i>)}
      {list.length ? null : <em>Empty</em>}
    </span>
  )
}

const OWN = Object.keys(WIDGETS).filter((id) => !id.startsWith('an-'))
/** Up or down past the next widget you can see. Hidden ones keep a place, so a single step might only pass one of those. */
function step(items, hidden, id, key, cols) {
  const order = (list) => list.filter((o) => !hidden.includes(o.i)).sort((a, b) => a.y - b.y || a.x - b.x).map((o) => o.i).join()
  let list = items
  for (let n = 0; n < items.length; n++) {
    const next = nudge(list, id, key, cols)
    if (next === list || order(next) !== order(items)) return next
    list = next
  }
  return list
}
const same = (a, b) => JSON.stringify(layoutFor(a, 'lg')) === JSON.stringify(layoutFor(b, 'lg'))

/** Two sections that share the chosen tab. */
export function Dashboards() {
  const { toast } = useStore()
  const navigate = useNavigate()
  const { data, failed, commit, setBoard } = useLayouts()
  const [tab, setTab] = useState(data.preset)
  const [trying, setTrying] = useState(null)
  const [said, setSaid] = useState('')
  const board = boardOf(data, tab)
  const name = PRESET_NAMES.find(([id]) => id === tab)[1]
  const shown = layoutFor(board, 'lg')
  const on = (id) => shown.some((o) => o.i === id)
  const rows = [...shown].sort((a, b) => a.y - b.y || a.x - b.x).map((o) => o.i).concat(OWN.filter((id) => !on(id)))

  /** Puts one tab back; undefined means its default. */
  const put = (tabId, before) => commit((d) => { const boards = { ...d.boards, [tabId]: before }; if (!before) delete boards[tabId]; return { boards } })
  const use = () => {
    const before = data.boards[tab]
    put(tab, trying.board)
    toast(`${trying.name} is now your ${name} layout`, () => put(tab, before))
    setTrying(null)
  }
  const restore = () => { const before = data.boards[tab]; put(tab); toast(`${name} is back to its default`, () => put(tab, before)) }
  const toggle = (id) => {
    const show = !on(id)
    setBoard(tab, (b) => (show ? addWidget(b, id) : { ...b, hidden: [...b.hidden, id] }))
    setSaid(`${WIDGETS[id].title} ${show ? 'shown' : 'hidden'}`)
  }
  const move = (id, by) => {
    const key = by < 0 ? 'ArrowUp' : 'ArrowDown'
    setBoard(tab, (b) => ({ ...(b.sm ? reorder(b, id, by) : b), lg: step(layoutFor(b, 'lg', true), b.hidden, id, key, 12), ...(b.md && { md: step(b.md, b.hidden, id, key, 6) }) }))
    setSaid(`${WIDGETS[id].title} moved ${by < 0 ? 'up' : 'down'}`)
  }
  const pickTab = (id) => { setTab(id); setTrying(null) }
  const tabs = <Segmented label="Dashboard tab to change" options={PRESET_NAMES} value={tab} onChange={pickTab} />

  return (
    <>
      <Section id="layouts" scope="layouts" sub="Your dashboard has four tabs. Choose one, then give it a ready-made arrangement or make your own.">
        <div className="st-bar">{tabs}{failed ? <span role="alert">Not saved: this browser refused the change.</span> : null}</div>
        <div className="st-tiles four" role="group" aria-label="Ready-made arrangements">
          {STARTERS.map((s) => <Tile key={s.id} on={same(s.board, board)} name={s.name} about={s.about} data-trying={trying?.id === s.id || undefined} onClick={() => setTrying(same(s.board, board) ? null : s)}><BoardMap board={s.board} /></Tile>)}
        </div>
        <div className="st-pair" data-one={trying ? undefined : ''}>
          <figure><BoardMap board={board} names /><figcaption>{name} now</figcaption></figure>
          {trying ? <figure><BoardMap board={trying.board} names /><figcaption>{name} with {trying.name}</figcaption></figure> : null}
        </div>
        <div className="actions">
          {trying ? (
            <><button type="button" className="btn primary" onClick={use}>Use {trying.name} for {name}</button><button type="button" className="btn" onClick={() => setTrying(null)}>Cancel</button></>
          ) : (
            <><button type="button" className="btn" onClick={() => { commit(() => ({ preset: tab })); navigate('/admin', { state: { edit: true } }) }}>Drag and resize on the dashboard</button>
              {data.boards[tab] ? <Undo onClick={restore}>Restore the original {name}</Undo> : null}</>
          )}
        </div>
      </Section>
      <Section id="widgets" scope="layouts" sub={`What the ${name} tab shows, from top to bottom. Hiding a widget keeps its place and its content.`}>
        <ul className="st-widgets">
          {rows.map((id) => {
            const w = WIDGETS[id]
            const up = on(id) && nudge(shown, id, 'ArrowUp', 12) === shown
            const down = on(id) && nudge(shown, id, 'ArrowDown', 12) === shown
            return (
              <li key={id} data-off={on(id) ? undefined : ''}>
                <Switch title={w.title} note={w.about} checked={on(id)} onChange={() => toggle(id)} />
                {on(id) ? <Fragment><button type="button" className="icon-btn" aria-label={`Move ${w.title} up`} disabled={up} onClick={() => move(id, -1)}><ArrowUp /></button><button type="button" className="icon-btn" aria-label={`Move ${w.title} down`} disabled={down} onClick={() => move(id, 1)}><ArrowDown /></button></Fragment> : null}
              </li>
            )
          })}
        </ul>
        <p className="sr-only" role="status">{said}</p>
      </Section>
    </>
  )
}
