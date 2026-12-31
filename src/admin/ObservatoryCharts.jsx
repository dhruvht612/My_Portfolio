import { useState } from 'react'
import { nameOf, SERVICES, STATUS } from './healthChecks'
import { useWidth } from './useWidth'

const clock = (t) => new Date(t).toLocaleTimeString('en-CA', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
export const Clock = ({ t }) => <time dateTime={new Date(t).toISOString()}>{clock(t)}</time>

/** One bar per recent check. A failed check is a hollow mark on the baseline. */
export function Bars({ checks, count = 24, label }) {
  const list = checks.slice(-count)
  const max = Math.max(...list.map((c) => c.ms ?? 0), 1)
  return (
    <svg className="so-bars" viewBox={`0 0 ${count * 5} 28`} role="img" aria-label={label} preserveAspectRatio="xMaxYMid meet">
      {list.map((c, i) => {
        const x = (count - list.length + i) * 5 + 1
        if (c.ms === null) return <rect key={c.run} x={x + 0.5} y="22.5" width="2" height="5" className="miss" />
        const h = Math.max(2, (c.ms / max) * 26)
        return <rect key={c.run} x={x} y={28 - h} width="3" height={h} data-last={i === list.length - 1 || undefined} />
      })}
    </svg>
  )
}

const round = (n) => { const p = 10 ** Math.floor(Math.log10(n)); return Math.ceil(n / p / 0.5) * 0.5 * p }
const PAD = { left: 44, right: 12, top: 12, bottom: 26 }

/** Response times over time. A line breaks where a check failed, and a cross marks it. */
export function History({ checks, ids, focus, height = 260 }) {
  const [box, width] = useWidth()
  const [at, setAt] = useState(null)
  const real = checks.filter((c) => ids.includes(c.service) && c.status !== 'not_configured')
  const [t0, t1] = [real[0]?.t, Math.max(...real.map((c) => c.t))]
  const max = round(Math.max(...real.map((c) => c.ms ?? 0), 50) * 1.05)
  const x = (t) => PAD.left + (t1 === t0 ? 1 : (t - t0) / (t1 - t0)) * (width - PAD.left - PAD.right)
  const y = (ms) => height - PAD.bottom - (ms / max) * (height - PAD.top - PAD.bottom)
  const times = [...new Set(real.map((c) => c.run))].map((run) => ({ run, t: real.find((c) => c.run === run).t }))
  const here = times.find((p) => p.run === at)
  const move = (e) => {
    const px = e.clientX - box.current.getBoundingClientRect().left
    setAt(times.reduce((a, p) => (Math.abs(x(p.t) - px) < Math.abs(x(a.t) - px) ? p : a)).run)
  }
  const line = (list) => {
    let pen = 'M'
    return list.map((c) => { if (c.ms === null) { pen = 'M'; return '' } const s = `${pen}${x(c.t).toFixed(1)} ${y(c.ms).toFixed(1)}`; pen = 'L'; return s }).join('')
  }
  const newest = times.slice(-20).reverse()
  return (
    <figure className="so-history">
      <div ref={box} className="so-plot" style={{ height }} onPointerMove={real.length ? move : undefined} onPointerDown={real.length ? move : undefined} onPointerLeave={() => setAt(null)}>
        {width && real.length ? (
          <svg width={width} height={height} role="img" aria-label={`Response times for ${ids.map(nameOf).join(', ')}. The table below lists them.`}>
            {[0, max / 2, max].map((v) => <g key={v}><line className="grid" x1={PAD.left} x2={width - PAD.right} y1={y(v)} y2={y(v)} /><text x={PAD.left - 10} y={y(v) + 4} textAnchor="end">{v}</text></g>)}
            {t1 > t0 ? <text x={PAD.left} y={height - 6}>{clock(t0)}</text> : null}
            <text x={width - PAD.right} y={height - 6} textAnchor="end">{clock(t1)}</text>
            {here ? <line className="cursor" x1={x(here.t)} x2={x(here.t)} y1={PAD.top} y2={height - PAD.bottom} /> : null}
            {ids.map((id) => {
              const list = real.filter((c) => c.service === id)
              const last = list.findLast((c) => c.ms !== null)
              return (
                <g key={id} data-line={ids.length > 1 ? SERVICES.findIndex((s) => s.id === id) : 0} data-faint={(focus && focus !== id) || undefined}>
                  <path d={line(list)} />
                  {list.filter((c) => c.ms === null).map((c) => <path key={c.run} className="fail" d={`M${x(c.t) - 3} ${y(0) - 7}l6 6m0-6l-6 6`} />)}
                  {last ? <circle cx={x(last.t)} cy={y(last.ms)} r="3" /> : null}
                </g>
              )
            })}
          </svg>
        ) : null}
        {!real.length ? <p>No measurements yet</p> : null}
        {here ? (
          <div className="so-tip" data-side={x(here.t) > width / 2 ? 'left' : 'right'} style={{ left: x(here.t) }}>
            <strong>{clock(here.t)}</strong>
            {real.filter((c) => c.run === at).map((c) => <span key={c.service}>{nameOf(c.service)}<b>{c.ms === null ? STATUS[c.status] : `${c.ms} ms`}</b></span>)}
          </div>
        ) : null}
      </div>
      {real.length ? (
        <details className="data-table">
          <summary>View as table</summary>
          <div tabIndex={0} role="group" aria-label="Response times in milliseconds"><table>
            <thead><tr><th scope="col">Time</th>{ids.map((id) => <th key={id} scope="col">{nameOf(id)}</th>)}</tr></thead>
            <tbody>{newest.map(({ run, t }) => <tr key={run}><td>{clock(t)}</td>{ids.map((id) => { const c = real.find((r) => r.run === run && r.service === id); return <td key={id}>{c ? (c.ms === null ? 'Failed' : `${c.ms} ms`) : ''}</td> })}</tr>)}</tbody>
          </table></div>
        </details>
      ) : null}
    </figure>
  )
}
