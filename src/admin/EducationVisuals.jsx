import { useMemo, useRef, useState } from 'react'
import { motion, useReducedMotionConfig } from 'framer-motion'
import { Plus } from 'lucide-react'
import EducationCampus from './EducationCampus'
import { tidy } from './educationData'
import { describe, dialPercent, linkPath, mapLayout, traced } from './educationScene'
import { LineList } from './ProfileLists'
import { useStore } from './store'
import { Panel, Segmented } from './ui'
import { useWidth } from './useWidth'
import './educationVisuals.css'

/* Every view takes the same four: the draft, the part pointed at (here or in the form), and what to do on
   pointing at or choosing a part. `set` changes a field, for the views that edit in place. */

function KnowledgeMap({ value, hot, onHover, onPick }) {
  const [box, width] = useWidth()
  const still = useReducedMotionConfig()
  const map = useMemo(() => (width ? mapLayout(value, width) : null), [value, width])
  const shown = map?.nodes.some((n) => n.id === hot) ? hot : null
  return (
    <div ref={box} className="edu-map" data-active={shown ? '' : undefined} style={{ height: map?.height ?? 320 }}>
      {map ? (
        <>
          <svg width={width} height={map.height} aria-hidden>
            {map.links.map((link, i) => <motion.path key={link.id} d={linkPath(link, map.narrow)} data-on={(shown && traced(link.id, shown) && traced(link.from.id, shown)) || undefined} initial={still ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, delay: i * 0.02 }} />)}
          </svg>
          {map.nodes.map(({ id, x, y, w }) => {
            const { name, note } = describe(id, value)
            return (
              <button key={id} type="button" className="edu-node" data-kind={id === 'root' ? 'root' : /p/.test(id) ? 'point' : id[0]} data-on={(shown && traced(id, shown)) || undefined} style={{ left: x, top: y, width: w }} title={name} onClick={() => onPick(id)} onPointerEnter={() => onHover(id)} onPointerLeave={() => onHover(null)} onFocus={() => onHover(id)} onBlur={() => onHover(null)}>
                <span>{name || 'Your degree'}</span>{id === 'root' ? <small>{note}</small> : null}
              </button>
            )
          })}
        </>
      ) : null}
    </div>
  )
}

/** Each group is a book, thicker with more points. It opens to be edited where it stands. */
function Bookshelf({ value, hot, onHover, set }) {
  const still = useReducedMotionConfig()
  const [picked, setPicked] = useState(null)
  const open = value.highlights[picked] ? picked : null
  const change = (part) => set('highlights', (list) => list.map((h, j) => (j === open ? { ...h, ...part } : h)))
  const add = () => { set('highlights', (list) => [...list, { title: '', bullets: [''] }]); setPicked(value.highlights.length) }
  return (
    <div className="edu-shelf">
      <ul>
        {value.highlights.map((g, i) => (
          <motion.li key={i} layout={!still} data-open={open === i || undefined}>
            <button type="button" className="edu-spine" aria-expanded={open === i} data-hot={(hot === `g${i}` || hot?.startsWith(`g${i}p`)) || undefined} style={{ width: Math.min(104, 44 + g.bullets.length * 8), height: 208 + ((i * 23) % 3) * 16 }} onClick={() => setPicked(open === i ? null : i)} onPointerEnter={() => onHover(`g${i}`)} onPointerLeave={() => onHover(null)}>
              <span>{g.title || 'Untitled group'}</span><small>{g.bullets.length}<span className="sr-only"> points</span></small>
            </button>
            {open === i ? (
              <motion.div className="edu-book" initial={still ? false : { rotateY: -75, opacity: 0 }} animate={{ rotateY: 0, opacity: 1 }} transition={{ duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }}>
                <input className="edu-title" value={g.title} placeholder="Group title" aria-label="Book title" onChange={(e) => change({ title: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault() }} />
                <LineList value={g.bullets} onChange={(bullets) => change({ bullets })} label={`${g.title || 'Book'} point`} add="Add point" placeholder="Describe one thing" />
              </motion.div>
            ) : null}
          </motion.li>
        ))}
        <motion.li layout={!still} className="edu-new"><button type="button" className="edu-spine" onClick={add}><span>Add a book</span><Plus aria-hidden /></button></motion.li>
      </ul>
    </div>
  )
}

const RING = 2 * Math.PI * 92

/** Drag round the ring to set progress. Focus areas are the marks outside it. */
function Dial({ value, hot, onHover, onPick, set }) {
  const ring = useRef(null)
  const [held, setHeld] = useState(false)
  const percent = value.progress || 0
  const go = (n) => set('progress', Math.min(100, Math.max(0, n)))
  const turn = (e) => {
    const r = ring.current.getBoundingClientRect()
    go(dialPercent(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2, percent))
  }
  const area = /^f/.test(hot ?? '') ? value.focus[Number(hot.slice(1))] : null
  const angle = (percent / 100) * 2 * Math.PI
  return (
    <div className="edu-dial">
      <div className="edu-dial-in">
        <svg
          ref={ring}
          viewBox="-120 -120 240 240"
          role="slider"
          tabIndex={0}
          aria-label="Degree progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          aria-valuetext={`${percent}%`}
          data-held={held || undefined}
          onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); setHeld(true); turn(e) }}
          onPointerMove={(e) => { if (held) turn(e) }}
          onPointerUp={() => setHeld(false)}
          onPointerCancel={() => setHeld(false)}
          onKeyDown={(e) => {
            const next = { ArrowUp: percent + 1, ArrowRight: percent + 1, ArrowDown: percent - 1, ArrowLeft: percent - 1, PageUp: percent + 10, PageDown: percent - 10, Home: 0, End: 100 }[e.key]
            if (next === undefined) return
            e.preventDefault()
            go(next)
          }}
        >
          <circle className="hit" r="92" />
          <circle className="track" r="92" />
          <circle className="fill" r="92" transform="rotate(-90)" strokeDasharray={`${(RING * percent) / 100} ${RING}`} />
          <circle className="knob" cx={Math.sin(angle) * 92} cy={-Math.cos(angle) * 92} r="9" />
        </svg>
        <p className="edu-dial-mid" aria-hidden>{area ? <strong className="is-area">{area}</strong> : <><strong>{percent}%</strong><span>of your degree</span></>}</p>
        {value.focus.map((name, i) => {
          const a = ((i + 0.5) / value.focus.length) * 2 * Math.PI
          return (
            <button key={name} type="button" className="edu-mark" aria-label={name} data-side={Math.sin(a) < 0 ? 'left' : 'right'} data-hot={hot === `f${i}` || undefined} style={{ left: `${50 + Math.sin(a) * 49}%`, top: `${50 - Math.cos(a) * 49}%` }} onClick={() => onPick(`f${i}`)} onPointerEnter={() => onHover(`f${i}`)} onPointerLeave={() => onHover(null)} onFocus={() => onHover(`f${i}`)} onBlur={() => onHover(null)}>
              <span>{name}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** What the public About page takes from here (FuturisticAbout.jsx and FuturisticAboutExtras.jsx). */
function SitePreview({ value, hot, onHover, onPick }) {
  const part = (id) => ({ type: 'button', 'data-hot': hot === id || undefined, onClick: () => onPick(id), onPointerEnter: () => onHover(id), onPointerLeave: () => onHover(null), onFocus: () => onHover(id), onBlur: () => onHover(null) })
  const v = tidy(value)
  return (
    <div className="edu-site">
      <h3>Education.</h3>
      <dl>
        <div><dt>Institution</dt><dd>Ontario Tech University <span className="tag">Fixed in the site’s code</span></dd></div>
        <div><dt>Focus</dt><dd>{v.focus.length ? v.focus.map((f, i) => <button key={f} {...part(`f${i}`)}>{f}</button>) : <span className="muted">The built-in list</span>}</dd></div>
      </dl>
      {v.highlights.length ? (
        <div className="edu-site-cards">
          {value.highlights.map((g, i) => (g.title.trim() || g.bullets.some((b) => b.trim()) ? (
            <article key={i}>
              <button {...part(`g${i}`)}><strong>{g.title || 'No title'}</strong></button>
              <ul>{g.bullets.map((b, p) => (b.trim() ? <li key={p}><button {...part(`g${i}p${p}`)}>{b}</button></li> : null))}</ul>
            </article>
          ) : null))}
        </div>
      ) : <p className="muted">The built-in highlights</p>}
      <p className="edu-hint">Visitors see changes after you save. Focus areas appear in the section above Education. School name, degree, logo, enrolment and progress are stored but not shown on your site today.</p>
    </div>
  )
}

const VIEWS = {
  campus: ['Campus', EducationCampus, 'Tiles are progress, towers are highlights, front blocks are focus areas. Drag to turn, click to edit.'],
  map: ['Map', KnowledgeMap, 'Point at a part to trace its branch. Click it to edit.'],
  shelf: ['Shelf', Bookshelf, 'Each highlight group is a book. Open one to edit it here.'],
  dial: ['Dial', Dial, 'Drag the ring to set your progress. The marks are your focus areas.'],
  site: ['Preview', SitePreview, 'What your public site takes from this page.'],
}

export default function EducationVisuals(props) {
  const { prefs, setPref } = useStore()
  const picked = prefs.educationView
  const view = VIEWS[picked] || picked === 'off' ? picked : 'campus'
  const [, View, sub] = VIEWS[view] ?? []
  return (
    <Panel title="Explore" sub={sub} className="edu-visuals" action={<Segmented label="Show" options={[...Object.entries(VIEWS).map(([id, [label]]) => [id, label]), ['off', 'Hide']]} value={view} onChange={(educationView) => { props.onHover(null); setPref({ educationView }) }} />}>
      {View ? <View {...props} /> : null}
    </Panel>
  )
}
