import { useEffect, useMemo, useRef, useState } from 'react'
import { useReducedMotionConfig } from 'framer-motion'
import { camera, project } from './ContributionSkyline'
import { campus, DEPTH, describe, LENGTH } from './educationScene'
import { Segmented } from './ui'
import { useWidth } from './useWidth'

const clamp = (v, most) => Math.min(most, Math.max(-most, v))

/** Moves every number towards its goal, new ones from zero, one shortly after another. */
function useEased(goal, still) {
  const [now, setNow] = useState(() => (still ? goal : {}))
  const live = useRef(now)
  const key = JSON.stringify(goal)
  useEffect(() => {
    const to = JSON.parse(key)
    const changed = Object.keys(to).filter((id) => !id.startsWith('cam') && to[id] !== (live.current[id] ?? 0))
    const wait = new Map(changed.map((id, n) => [id, Math.min(700, n * 7)]))
    const began = performance.now()
    let last = began
    let frame
    const step = (t) => {
      const part = 1 - Math.exp(-Math.max(0, t - last) / 90)
      last = t
      let busy = false
      live.current = Object.fromEntries(Object.entries(to).map(([id, end]) => {
        const from = live.current[id] ?? 0
        if (still || Math.abs(end - from) < 0.002) return [id, end]
        busy = true
        return [id, t - began < (wait.get(id) ?? 0) ? from : from + (end - from) * part]
      }))
      setNow(live.current)
      if (busy) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [key, still])
  return now
}

const path = (points) => `M${points.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L')}Z`

/** The top and the two sides that face the viewer. */
function Box({ at, box: { id, kind, x, y, w, on }, z, h, hot, next }) {
  const [X, Y, Z] = [x + w, y + w, z + h]
  return (
    <g data-id={id} data-kind={kind} data-on={on || undefined} data-hot={hot || undefined} data-next={next || undefined}>
      <path className="side-a" d={path([at(X, y, z), at(X, Y, z), at(X, Y, Z), at(X, y, Z)])} />
      <path className="side-b" d={path([at(x, Y, z), at(X, Y, z), at(X, Y, Z), at(x, Y, Z)])} />
      <path className="top" d={path([at(x, y, Z), at(X, y, Z), at(X, Y, Z), at(x, Y, Z)])} />
    </g>
  )
}

/** Drag to turn, double-click to reset. One Tab stop: arrows move between parts, Enter chooses. */
export default function EducationCampus({ value, hot, onHover, onPick }) {
  const still = useReducedMotionConfig()
  const [frame, width] = useWidth()
  const [view, setView] = useState('3d')
  const [turn, setTurn] = useState({ yaw: 0, elev: 0 })
  const drag = useRef(null)
  const { towers, tiles, blocks } = useMemo(() => campus(value), [value])
  const all = [...towers, ...tiles, ...blocks]
  const now = useEased({ camE: view === '3d' ? 1 : 0, camYaw: turn.yaw, camElev: turn.elev, ...Object.fromEntries(all.map((b) => [b.id, b.h])) }, still)

  const height = width < 600 ? 280 : 400
  const e = now.camE ?? 0
  const cam = camera(e, now.camYaw ?? 0, now.camElev ?? 0)
  const tallest = Math.max(1, ...value.highlights.map((g) => 0.3 + g.bullets.length * 0.83))
  const bounds = (c) => {
    const ground = [[0, 0], [LENGTH, 0], [0, DEPTH], [LENGTH, DEPTH]].map(([x, y]) => project(c, x, y, 0))
    const roofs = [[0, 0], [2, 0], [0, DEPTH]].map(([x, y]) => project(c, x, y, tallest))
    const xs = ground.map((p) => p[0])
    const ys = [...ground, ...roofs].map((p) => p[1])
    return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) }
  }
  const b = bounds(cam)
  const rest = bounds(camera(e))
  /* Sized for the resting view, so turning it does not zoom in and out. */
  const scale = Math.max(1, Math.min((width - 16) / (rest.right - rest.left), (height - 48) / Math.max(rest.bottom - rest.top, b.bottom - b.top)))
  const at = (x, y, z) => {
    const [sx, sy] = project(cam, x, y, z)
    return [width / 2 + (sx - (b.left + b.right) / 2) * scale, height / 2 + 12 + (sy - (b.top + b.bottom) / 2) * scale]
  }

  const placed = new Map()
  let z = 0
  for (const box of all) {
    if (!box.stacked) z = 0
    const h = now[box.id] ?? 0
    placed.set(box.id, { z, h })
    z += h + 0.08
  }
  const target = /^t/.test(hot ?? '') ? Number(hot.slice(1)) : null
  const progress = value.progress || 0
  const between = (n) => target !== null && (target > progress ? n > progress && n <= target : n > target && n <= progress)
  const hotBox = all.find((x) => x.id === hot)
  const tip = hotBox && width ? { ...describe(hot, value), at: at(hotBox.x + hotBox.w / 2, hotBox.y + hotBox.w / 2, placed.get(hot).z + placed.get(hot).h) } : null

  /* Names over the towers, nearest first. One that would run into another is left out. */
  const names = []
  if (width > 640 && view === '3d') {
    for (const t of towers.filter((x) => !x.stacked).reverse()) {
      const i = Number(t.id.slice(1))
      const { title, bullets } = value.highlights[i]
      const roof = placed.get(`g${i}p${bullets.length - 1}`) ?? placed.get(t.id)
      const [x, top] = at(t.x + t.w / 2, t.y + t.w / 2, roof.z + roof.h)
      const y = top - t.w * scale * 0.5 - 6
      if (!names.some((n) => Math.abs(n.y - y) < 18 && Math.abs(n.x - x) < (n.title.length + title.length) * 3.8)) names.push({ id: t.id, title, x, y })
    }
  }

  const strips = [towers, tiles, blocks].filter((s) => s.length)
  const onKeyDown = (ev) => {
    if ((ev.key === 'Enter' || ev.key === ' ') && hotBox) { ev.preventDefault(); onPick(hot); return }
    const [along, across] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key] ?? []
    if (along === undefined) return
    ev.preventDefault()
    const s = strips.findIndex((strip) => strip.some((x) => x.id === hot))
    if (s < 0) { onHover(strips[0][0].id); return }
    if (across) { const strip = strips[Math.min(strips.length - 1, Math.max(0, s + across))]; if (strip !== strips[s]) onHover((strip === tiles ? tiles[Math.max(0, progress - 1)] : strip[0]).id); return }
    onHover((strips[s][strips[s].findIndex((x) => x.id === hot) + along] ?? hotBox).id)
  }

  return (
    <div className="edu-campus" ref={frame} style={{ height }}>
      <svg
        width={width}
        height={height}
        tabIndex={0}
        role="application"
        aria-label={`Campus: ${progress}% complete, ${value.highlights.length} highlight groups, ${value.focus.length} focus areas. Use the arrow keys to move and Enter to choose.`}
        data-flat={view === 'flat' || undefined}
        onKeyDown={onKeyDown}
        onBlur={() => onHover(null)}
        onPointerDown={(ev) => { if (!ev.button) drag.current = { x: ev.clientX, y: ev.clientY, ...turn, moved: false } }}
        onPointerMove={(ev) => {
          const d = drag.current
          if (!d) { onHover(ev.target.closest('[data-id]')?.dataset.id ?? null); return }
          const [dx, dy] = [ev.clientX - d.x, ev.clientY - d.y]
          if (!d.moved && Math.hypot(dx, dy) < 5) return
          if (!d.moved) { d.moved = true; ev.currentTarget.setPointerCapture(ev.pointerId); onHover(null) }
          if (view === '3d') setTurn({ yaw: clamp(d.yaw + dx * 0.006, 0.64), elev: ev.pointerType === 'mouse' ? clamp(d.elev + dy * 0.004, 0.27) : d.elev })
        }}
        onPointerUp={(ev) => {
          const id = ev.target.closest('[data-id]')?.dataset.id
          if (drag.current && !drag.current.moved && id) onPick(id)
          drag.current = null
        }}
        onPointerCancel={() => { drag.current = null }}
        onPointerLeave={() => { if (!drag.current?.moved) { drag.current = null; onHover(null) } }}
        onDoubleClick={() => setTurn({ yaw: 0, elev: 0 })}
      >
        {width ? all.map((box) => <Box key={box.id} at={at} box={box} {...placed.get(box.id)} hot={box.id === hot} next={box.kind === 'tile' && between(Number(box.id.slice(1)))} />) : null}
        {names.map((n) => <text key={n.id} x={n.x} y={n.y} opacity={tip ? 0.25 : e}>{n.title}</text>)}
      </svg>
      <div className="edu-campus-view"><Segmented label="Angle" options={[['flat', 'Flat'], ['3d', '3D']]} value={view} onChange={setView} /></div>
      <div aria-live="polite">
        {tip ? <div className="chart-tip edu-tip" style={{ left: Math.min(width - 110, Math.max(110, tip.at[0])), top: Math.max(58, tip.at[1] - 12) }}><strong>{tip.name}</strong><span>{tip.note}</span></div> : null}
      </div>
    </div>
  )
}
