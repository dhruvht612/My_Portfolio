import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import GridLayout, { useContainerWidth } from 'react-grid-layout'
import { ArrowDown, ArrowUp, Check, Eye, EyeOff, GripVertical, MoreHorizontal, Plus, RotateCcw, SlidersHorizontal, X } from 'lucide-react'
import { addWidget, boardOf, COLS, GAP, layoutFor, load, minSize, nudge, orderFor, PRESET_NAMES, removeWidget, reorder, ROW, WIDGETS } from './layouts'
import { useStore } from './store'
import { Ago, Dialog, Menu, Segmented } from './ui'
import { useLayouts } from './useLayouts'
import './dashboard.css'

/* A grid of widgets you can move, resize, hide, add and reset. The dashboard and the analytics
   overview both use it. */

function SaveState({ data, recovered, failed, retry }) {
  if (failed) return <span role="alert">Not saved: this browser refused the change. <button type="button" className="link" onClick={retry}>Try again</button></span>
  if (recovered) return <span role="alert">Your saved layout could not be read, so this is the default. The old copy was kept.</span>
  return <span>{data.at ? <>Layout saved <Ago at={data.at} /></> : 'Default layout'}</span>
}

/** The footprint a widget starts with, drawn on the 12-column grid. */
function Glyph({ size: [w, h] }) {
  return <svg className="glyph" viewBox="0 0 48 32" aria-hidden><rect x="0.5" y="0.5" width="47" height="31" rx="4" /><rect className="fill" x="4" y="4" width={(w / 12) * 40} height={(h / 12) * 24} rx="2" /></svg>
}

function Library({ board, own, onAdd, onClose }) {
  const state = (id) => (board.hidden.includes(id) ? 'hidden' : board.lg.some((o) => o.i === id) ? 'on' : 'off')
  const [said, setSaid] = useState('')
  return (
    <Dialog label="Add a widget" className="drawer library" onClose={onClose}>
      <header>
        <div><h2>Add a widget</h2><p>New widgets take the first free space. Removing one never deletes your content.</p></div>
        <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}><X /></button>
      </header>
      <ul className="drawer-body">
        {own.map((id) => {
          const w = WIDGETS[id]
          const now = state(id)
          return (
            <li key={id}>
              <Glyph size={w.size} />
              <span className="txt"><strong>{w.title}</strong><span>{w.about}</span></span>
              {now === 'on' ? <span className="on-board"><Check aria-hidden />Added</span> : (
                <button type="button" className="btn" aria-label={`${now === 'hidden' ? 'Show' : 'Add'} ${w.title}`} onClick={() => { onAdd(id); setSaid(`${w.title} is on the page`) }}>{now === 'hidden' ? 'Show' : 'Add'}</button>
              )}
            </li>
          )
        })}
      </ul>
      <p className="sr-only" role="status">{said}</p>
    </Dialog>
  )
}

const ARROWS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']

function Tools({ id, mode, hidden, first, last, act }) {
  const { title } = WIDGETS[id]
  return (
    <div className="tools">
      {mode === 'sm' ? (
        <>
          <button type="button" className="icon-btn" disabled={first} aria-label={`Move ${title} up`} onClick={() => act('order', id, -1)}><ArrowUp /></button>
          <button type="button" className="icon-btn" disabled={last} aria-label={`Move ${title} down`} onClick={() => act('order', id, 1)}><ArrowDown /></button>
        </>
      ) : (
        <button
          type="button" className="icon-btn grip" aria-label={`Move ${title}`} aria-describedby="edit-help"
          onKeyDown={(e) => { if (ARROWS.includes(e.key)) { e.preventDefault(); act('nudge', id, e.key) } }}
        ><GripVertical /></button>
      )}
      <button type="button" className="icon-btn" aria-label={`${hidden ? 'Show' : 'Hide'} ${title}`} onClick={() => act('hide', id)}>{hidden ? <EyeOff /> : <Eye />}</button>
      <Menu label={`Options for ${title}`} className="icon-btn" trigger={<MoreHorizontal aria-hidden />}>
        {mode === 'sm' ? null : (
          <>
            <button type="button" onClick={() => act('size', id, 'full')}>Full width</button>
            <button type="button" onClick={() => act('size', id, 'default')}>Default size</button>
            <hr />
          </>
        )}
        <button type="button" onClick={() => act('hide', id)}>{hidden ? 'Show' : 'Hide, keep its place'}</button>
        <button type="button" onClick={() => act('remove', id)}>Remove from this layout</button>
      </Menu>
    </div>
  )
}

/** The card around a widget. `stacked` is the phone view, where height follows the content instead of the grid. */
function Widget({ id, spec: { Body, sub, bare }, stacked, inert, hidden, children }) {
  const body = useRef(null)
  const [box, setBox] = useState(null)
  useEffect(() => {
    const watch = new ResizeObserver(([entry]) => setBox({ width: Math.round(entry.contentRect.width), height: Math.round(entry.contentRect.height) }))
    watch.observe(body.current)
    return () => watch.disconnect()
  }, [])
  const height = stacked ? 0 : box?.height ?? 0
  const fit = (row, taken = 0) => (height ? Math.max(1, Math.floor((height - taken + 1) / row)) : 5)

  return (
    <section className={`panel widget ${bare ? 'bare' : ''}`} data-widget={id} data-stacked={stacked || undefined} data-hidden={hidden || undefined} aria-labelledby={`w-${id}`}>
      <div className="widget-inner" inert={inert}>
        <header className={bare ? 'sr-only' : 'widget-head'}>
          <h2 id={`w-${id}`}>{WIDGETS[id].title}</h2>
          {sub ? <p>{sub}</p> : null}
        </header>
        <div className="widget-body" ref={body}>
          {box ? <Body width={box.width} height={height} fit={fit} /> : null}
        </div>
      </div>
      {children}
    </section>
  )
}

/** bodies: { [widget id]: { Body, sub, bare } }, the widgets this board may hold.
    fixed: always show this preset, with no tabs to switch. */
export default function Board({ bodies, fixed, title }) {
  const { toast } = useStore()
  const { data, recovered, failed, commit, setBoard } = useLayouts()
  const { width, mounted, containerRef } = useContainerWidth({ measureBeforeMount: true })
  /* Settings links here with { edit: true }. */
  const { state } = useLocation()
  const [editing, setEditing] = useState(Boolean(state?.edit))
  const [library, setLibrary] = useState(false)
  const [said, setSaid] = useState('')
  const added = useRef(null)

  const preset = fixed ?? data.preset
  const board = boardOf(data, preset)
  const name = title ?? PRESET_NAMES.find(([id]) => id === preset)[1]
  const mode = width >= 940 ? 'lg' : width >= 600 ? 'md' : 'sm'
  const cols = COLS[mode]
  const layout = mode === 'sm' ? [] : layoutFor(board, mode, editing)
  /* Reading order follows the picture. While editing it stays put, so a moved widget keeps focus. */
  const ids = mode === 'sm' ? orderFor(board, editing)
    : editing ? Object.keys(WIDGETS).filter((id) => layout.some((o) => o.i === id))
      : [...layout].sort((a, b) => a.y - b.y || a.x - b.x).map((o) => o.i)

  /** Puts one preset back to `before`; undefined means its default. Other presets are left alone. */
  const restore = (before) => () => commit((d) => {
    const boards = { ...d.boards, [preset]: before }
    if (!before) delete boards[preset]
    return { boards }
  })
  const setLayout = (next) => {
    const plain = next.map(({ i, x, y, w, h }) => ({ i, x, y, w, h }))
    const key = (list) => JSON.stringify([...list].sort((a, b) => a.i.localeCompare(b.i)))
    if (key(plain) !== key(layout)) setBoard(preset, (b) => ({ ...b, [mode]: plain }))
  }

  const act = (what, id, arg) => {
    const { title } = WIDGETS[id]
    if (what === 'order') {
      setBoard(preset, (b) => reorder(b, id, arg))
      setSaid(`${title} moved ${arg < 0 ? 'up' : 'down'}`)
    }
    if (what === 'nudge') {
      const next = nudge(layout, id, arg, cols)
      setLayout(next)
      const spot = next.find((o) => o.i === id)
      setSaid(next === layout ? `${title} cannot move further` : `${title} at column ${spot.x + 1}, row ${spot.y + 1}`)
    }
    if (what === 'size') {
      const [w, h] = arg === 'full' ? [cols, layout.find((o) => o.i === id).h] : WIDGETS[id].size
      const resized = layout.map((o) => (o.i === id ? { ...o, w, h } : o))
      setLayout(layoutFor({ ...board, [mode]: resized }, mode, true))
    }
    if (what === 'hide') {
      const hide = !board.hidden.includes(id)
      setBoard(preset, (b) => ({ ...b, hidden: hide ? [...b.hidden, id] : b.hidden.filter((x) => x !== id) }))
      setSaid(`${title} ${hide ? 'hidden' : 'shown'}`)
    }
    if (what === 'remove') {
      const before = data.boards[preset]
      setBoard(preset, (b) => removeWidget(b, id))
      toast(`${title} removed from ${name}`, restore(before))
      document.getElementById('add-widget')?.focus()
    }
  }

  const reset = () => {
    const before = data.boards[preset]
    if (before) restore(undefined)()
    toast(before ? `${name} is back to its default` : `${name} is already the default`, before && restore(before))
  }
  const openLibrary = () => { setEditing(true); setLibrary(true) }
  const closeLibrary = () => {
    setLibrary(false)
    const id = added.current
    added.current = null
    if (id) requestAnimationFrame(() => document.querySelector(`[data-widget="${id}"]`)?.scrollIntoView({ block: 'center' }))
  }

  const frame = (id, n) => {
    const hidden = board.hidden.includes(id)
    return (
      <Widget id={id} spec={bodies[id]} stacked={mode === 'sm'} inert={editing} hidden={hidden}>
        {editing ? <Tools id={id} mode={mode} hidden={hidden} first={n === 0} last={n === ids.length - 1} act={act} /> : null}
      </Widget>
    )
  }

  return (
    <div className="dash" data-editing={editing || undefined}>
      <div className="dash-bar">
        {fixed ? null : <Segmented label="Dashboard layout" value={preset} onChange={(next) => commit(() => ({ preset: next }))} options={PRESET_NAMES} />}
        <p className="saved"><SaveState data={data} recovered={recovered} failed={failed} retry={() => commit(() => ({}))} /></p>
        <div className="actions">
          {editing ? <button type="button" className="btn quiet" onClick={reset}><RotateCcw aria-hidden /><span>Reset<span className="wide-only"> to default</span></span></button> : null}
          <button type="button" className="btn" id="add-widget" onClick={openLibrary}><Plus aria-hidden />Add widget</button>
          <button type="button" className={`btn ${editing ? 'primary' : ''}`} onClick={() => setEditing(!editing)}>{editing ? <Check aria-hidden /> : <SlidersHorizontal aria-hidden />}{editing ? 'Done' : 'Edit layout'}</button>
        </div>
        {editing ? <p className="edit-help" id="edit-help">{mode === 'sm' ? 'Use the arrows to change the order. Changes save as you make them.' : 'Drag a handle to move a widget and an edge or corner to resize it, or focus either one and use the arrow keys. Changes save as you make them.'}</p> : null}
      </div>
      <p className="sr-only" role="status">{said}</p>

      <div ref={containerRef} className="board" style={{ '--cols': cols, '--gap': `${GAP}px` }}>
        {!mounted ? null : ids.length === 0 ? (
          <div className="blank">
            <h2>{board.lg.length ? `Every widget in ${name} is hidden` : `${name} is empty`}</h2>
            <p>{board.lg.length ? 'Choose Edit layout to show them again.' : fixed ? 'Add the widgets you want, or choose Edit layout and then Reset.' : 'Add the widgets you want, or start from a copy of another layout.'}</p>
            <div className="actions">
              <button type="button" className="btn primary" onClick={openLibrary}><Plus aria-hidden />Add widget</button>
              {board.lg.length || fixed ? null : PRESET_NAMES.filter(([id]) => id !== preset && boardOf(data, id).lg.length).map(([id, label]) => (
                <button key={id} type="button" className="btn" onClick={() => setBoard(preset, () => boardOf(load().data, id))}>Copy {label}</button>
              ))}
            </div>
          </div>
        ) : mode === 'sm' ? (
          <div className="stack">{ids.map((id, n) => <div key={id}>{frame(id, n)}</div>)}</div>
        ) : (
          <GridLayout
            width={width}
            layout={layout.map((o) => { const [minW, minH] = minSize(o.i, cols); return { ...o, minW, minH, maxH: 40 } })}
            gridConfig={{ cols, rowHeight: ROW, margin: [GAP, GAP], containerPadding: [0, 0] }}
            dragConfig={{ enabled: editing, handle: '.grip', enableUserSelectHack: false }}
            resizeConfig={{ enabled: editing, handles: ['e', 's', 'se'], enableUserSelectHack: false }}
            onDragStop={setLayout}
            onResizeStop={setLayout}
          >
            {ids.map((id, n) => (
              <div key={id} onContextMenu={editing ? (e) => { e.preventDefault(); e.currentTarget.querySelector('.tools .menu > button').click() } : undefined}>{frame(id, n)}</div>
            ))}
          </GridLayout>
        )}
      </div>
      {library ? <Library board={board} own={Object.keys(bodies)} onAdd={(id) => { added.current = id; setBoard(preset, (b) => addWidget(b, id)) }} onClose={closeLibrary} /> : null}
    </div>
  )
}
