import { useEffect, useState } from 'react'
import { onlineAfter, rowAt, STOPS, stopOf, track } from '../../api/_lib/pipeline'
import { useWidth } from './useWidth'

const ROWS = ['Pushed', 'Runner ready', ...STOPS.map((s) => s.name)]
const LIVE = ROWS.length + 0.35
const STEP = 50
const TOP = 34

/** Stations down the side, seconds along the top, one line per run. Steeper is quicker. */
export default function Timetable({ runs, selected, onSelect, replay, onReplayEnd }) {
  const [box, width] = useWidth()
  const [hover, setHover] = useState(null)
  const [clock, setClock] = useState(null)
  const [now, setNow] = useState(() => Date.now())
  const run = runs.find((r) => r.id === selected)
  const running = runs.some((r) => r.result === 'running')
  const seconds = (r) => (r.result === 'running' ? Math.round((now - Date.parse(r.at)) / 1000) : null)
  const left = width < 400 ? 112 : 132
  const right = 24
  const longest = Math.max(30, ...runs.flatMap((r) => track(r, seconds(r)).map((p) => p.t)))
  /* A release that went online long after its run is left off, so it cannot squash every other line. The list below still says when. */
  const arrival = (r) => { const t = onlineAfter(r); return t !== null && t <= longest * 1.5 ? t : null }
  const end = Math.max(longest, ...runs.map((r) => arrival(r) ?? 0))
  const every = [5, 10, 15, 30, 60, 120, 300, 600].find((n) => (end / n) * 46 < width - left - right) ?? 1200
  const x = (t) => left + (t / end) * (width - left - right)
  const y = (row) => TOP + row * STEP
  const height = y(LIVE) + 30
  const path = (points) => points.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)} ${y(p.row).toFixed(1)}`).join('')

  useEffect(() => {
    if (!running) return undefined
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [running])

  const total = run ? Math.max(track(run, seconds(run)).at(-1).t, arrival(run) ?? 0) : 0
  useEffect(() => {
    if (!replay) return undefined
    let frame
    let start
    const tick = (ms) => {
      start ??= ms
      const t = ((ms - start) / 1000) * 10 /* ten times real speed */
      if (t >= total) { setClock(null); onReplayEnd(); return }
      setClock(t)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(frame); setClock(null) }
  }, [replay, total, onReplayEnd])

  const points = run ? track(run, seconds(run)) : []
  const online = run ? arrival(run) : null
  const at = clock === null ? null : run.stops.find((s) => clock >= s.from && clock < (s.to ?? Infinity))
  const over = runs.find((r) => r.id === hover)
  return (
    <div className="rl-chart" ref={box} style={{ height }}>
      {width ? (
        <svg width={width} height={height} aria-hidden>
          <defs><clipPath id="rl-played"><rect x="0" y="0" width={clock === null ? width : x(clock)} height={height} /></clipPath></defs>
          {Array.from({ length: Math.floor(end / every) + 1 }, (_, i) => i * every).map((t) => (
            <g key={t}><line className="tick" x1={x(t)} x2={x(t)} y1={TOP - 8} y2={y(LIVE)} /><text x={x(t)} y={14} textAnchor="middle">{t === 0 ? '0 s' : t}</text></g>
          ))}
          {ROWS.map((name, i) => <g key={name}><line className="rail" x1={left} x2={width - right} y1={y(i)} y2={y(i)} /><text className="station" x="0" y={y(i) + 4}>{name}</text></g>)}
          <line className="rail live" x1={left} x2={width - right} y1={y(LIVE)} y2={y(LIVE)} />
          <text className="station" x="0" y={y(LIVE) + 4}>Online</text>
          {runs.map((r) => {
            const p = track(r, seconds(r))
            const last = p.at(-1)
            const went = arrival(r)
            return (
              <g key={r.id} className="run" data-on={hover === r.id || undefined} data-selected={r.id === selected || undefined}>
                <path d={path(p)} />
                {last.end ? <path className="broken" d={`M${x(last.t) - 4} ${y(last.row) - 4}l8 8m0-8l-8 8`} /> : null}
                {went !== null ? <circle cx={x(went)} cy={y(LIVE)} r="3" /> : null}
                <path className="hit" d={path(p)} onPointerEnter={() => setHover(r.id)} onPointerLeave={() => setHover(null)} onClick={() => onSelect(r.id)} />
              </g>
            )
          })}
          {run ? (
            <g key={run.id} className="trip" data-replay={clock !== null || undefined}>
              <g clipPath="url(#rl-played)">
                {online !== null ? <path className="ship" d={`M${x(0)} ${y(0)}C${x(0)} ${y(LIVE - 2)} ${x(online)} ${y(3)} ${x(online)} ${y(LIVE)}`} /> : null}
                <path className="line" d={path(points)} pathLength="1" />
                {points.map((p) => (p.end === 'running' ? <circle key={p.row} className="moving" cx={x(p.t)} cy={y(p.row)} r="5" />
                  : p.end ? <path key={p.row} className="broken" d={`M${x(p.t) - 6} ${y(p.row) - 6}l12 12m0-12l-12 12`} />
                  : <circle key={p.row} cx={x(p.t)} cy={y(p.row)} r="4" />))}
                {online !== null ? <circle className="arrived" cx={x(online)} cy={y(LIVE)} r="6" /> : null}
              </g>
              {clock !== null ? <><line className="cursor" x1={x(clock)} x2={x(clock)} y1={TOP - 8} y2={y(LIVE)} /><circle className="train" cx={x(clock)} cy={y(rowAt(points, clock))} r="7" /></> : null}
            </g>
          ) : null}
        </svg>
      ) : null}
      {clock !== null ? <p className="rl-clock"><b>{Math.floor(clock)} s</b>{at ? stopOf(at.key).doing : clock < (run.stops[0]?.from ?? 0) ? 'Waiting for a runner' : 'Finished'}</p>
        : over && over.id !== selected ? <p className="rl-clock"><b>Run {over.number}</b><span>{over.title}</span></p> : null}
    </div>
  )
}
