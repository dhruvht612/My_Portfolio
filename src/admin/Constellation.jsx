import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { motion, useReducedMotionConfig } from 'framer-motion'
import { layout, levelText, nearest, thread } from './skillData'
import SkillMark from './SkillMark'

/** The map. One Tab stop: arrow keys move between stars, Enter selects, Escape clears. */
export default function Constellation({ list, selected, onSelect, facet, onGroup }) {
  const box = useRef(null)
  const [width, setWidth] = useState(0)
  const [hover, setHover] = useState(null)
  const [cursor, setCursor] = useState(null)
  const still = useReducedMotionConfig()

  useLayoutEffect(() => {
    const measure = () => setWidth(box.current.clientWidth)
    measure()
    const seen = new ResizeObserver(measure)
    seen.observe(box.current)
    return () => seen.disconnect()
  }, [])

  const map = useMemo(() => (width ? layout(list, width) : null), [list, width])
  const points = map ? [...map.hubs, ...map.nodes] : []
  const skills = new Map(list.flatMap((c) => c.rows.map((x) => [x.id, x])))
  const current = points.some((p) => p.id === cursor) ? cursor : points.some((p) => p.id === selected) ? selected : points[0]?.id
  const active = hover ?? selected
  const activeGroup = map?.nodes.find((n) => n.id === active)?.group ?? (map?.hubs.some((h) => h.id === active) ? active : null)

  /* The same name in another group: the one link between groups that the data really has. */
  const twin = skills.get(active)
  const ends = map && twin ? map.nodes.filter((n) => skills.get(n.id).title.toLowerCase() === twin.title.toLowerCase()) : []

  const onKeyDown = (e) => {
    if (e.key === 'Escape' && selected) { onSelect(null); return }
    if (!e.key.startsWith('Arrow')) return
    e.preventDefault()
    const next = nearest(points, points.find((p) => p.id === current), e.key)
    if (next) box.current.querySelector(`[data-id="${CSS.escape(next.id)}"]`)?.focus()
  }
  const common = (id) => ({
    'data-id': id,
    tabIndex: id === current ? 0 : -1,
    onFocus: () => setCursor(id),
    onPointerEnter: (e) => { if (e.pointerType === 'mouse') setHover(id) },
    onPointerLeave: () => setHover(null),
  })
  const ease = [0.2, 0.8, 0.2, 1]
  const move = (i) => (still ? { duration: 0 } : { duration: 0.6, ease, delay: Math.min(i * 0.012, 0.35) })

  return (
    <div ref={box} className="sk-map" role="group" aria-label="Skill constellation. Use the arrow keys to move between skills." data-narrow={map?.narrow || undefined} data-active={activeGroup ? '' : undefined} style={{ height: map?.height ?? 560 }} onKeyDown={onKeyDown}>
      {map ? (
        <>
          <svg className="sk-lines" width={width} height={map.height} aria-hidden>
            {map.nodes.map((n, i) => {
              const hub = map.hubs.find((h) => h.id === n.group)
              return (
                <motion.path
                  key={n.id}
                  data-tone={list.find((c) => c.group.id === n.group).tone}
                  data-on={activeGroup === n.group || undefined}
                  data-hot={active === n.id || undefined}
                  initial={{ pathLength: 0, d: thread(hub, n, map.narrow) }}
                  animate={{ pathLength: 1, d: thread(hub, n, map.narrow) }}
                  transition={move(i)}
                />
              )
            })}
            {ends.length > 1 && !map.narrow ? ends.slice(1).map((n) => <path key={n.id} className="twin" d={thread(ends[0], n, false)} />) : null}
          </svg>
          {map.hubs.map((h) => {
            const c = list.find((x) => x.group.id === h.id)
            return (
              <motion.div key={h.id} className="sk-at" initial={false} animate={{ x: h.x, y: h.y }} transition={move(0)}>
                <button type="button" className="sk-hub" data-tone={c.tone} data-on={activeGroup === h.id || undefined} aria-pressed={facet === c.group.title} onClick={() => onGroup(facet === c.group.title ? '' : c.group.title)} {...common(h.id)}>
                  <strong>{c.group.title}</strong> <span>{c.rows.length}<span className="sr-only"> {c.rows.length === 1 ? 'skill' : 'skills'}</span></span>
                </button>
              </motion.div>
            )
          })}
          {map.nodes.map((n, i) => {
            const x = skills.get(n.id)
            const hub = map.hubs.find((h) => h.id === n.group)
            return (
              <motion.div key={n.id} className="sk-at" initial={{ x: hub.x, y: hub.y, opacity: 0 }} animate={{ x: n.x, y: n.y, opacity: 1 }} transition={move(i)}>
                <button type="button" className="sk-star" data-label={n.label} data-tone={list.find((c) => c.group.id === n.group).tone} data-on={activeGroup === n.group || undefined} data-twin={(ends.length > 1 && ends.some((t) => t.id === n.id)) || undefined} aria-pressed={selected === n.id} aria-label={`${x.title}, ${levelText(x.level)}, ${x.group}`} title={x.title.length > 16 ? x.title : undefined} onClick={() => onSelect(selected === n.id ? null : n.id)} {...common(n.id)}>
                  <SkillMark level={x.level} />
                  <span>{x.title}</span>
                </button>
              </motion.div>
            )
          })}
        </>
      ) : null}
    </div>
  )
}
