import { useMemo } from 'react'
import { DEGRADED_MS } from '../hooks/useSystemHealth'
import { LINKS, nameOf, plan, R, SERVICES, stateText } from './healthChecks'
import { useWidth } from './useWidth'

const CIRCLE = 2 * Math.PI * (R - 3)

/** The state as a shape, so it never depends on colour. */
export function Mark({ status }) {
  return (
    <svg className="so-mark" viewBox="0 0 12 12" aria-hidden data-status={status}>
      {status === 'operational' ? <circle cx="6" cy="6" r="4" className="fill" />
        : status === 'degraded' ? <><circle cx="6" cy="6" r="4" /><path d="M6 2a4 4 0 0 1 0 8z" className="fill" /></>
        : status === 'down' ? <path d="M2.5 2.5l7 7m0-7l-7 7" />
        : <circle cx="6" cy="6" r="4" strokeDasharray="2 2" />}
    </svg>
  )
}

/** The services and what depends on what. Each ring fills towards the point where a service counts as slow. */
export default function Topology({ now, busy, started, open, onOpen }) {
  const [box, width] = useWidth()
  const map = useMemo(() => (width ? plan(width) : null), [width])
  return (
    <div ref={box} className="so-map" data-narrow={map?.narrow || undefined} style={{ height: map?.height ?? 544 }}>
      {map ? (
        <>
          <svg width={width} height={map.height} aria-hidden>
            {map.lines.map((l) => {
              const state = now[l.via]?.status
              return (
                <g key={l.id} data-off={!state || state === 'not_configured' || undefined} data-down={state === 'down' || undefined}>
                  <path d={l.d} className="wire" />
                  {started[l.via] ? <path key={started[l.via]} d={l.d} pathLength="100" className="pulse" data-busy={busy.includes(l.via) || undefined} /> : null}
                </g>
              )
            })}
          </svg>
          <ul>
            {SERVICES.map(({ id, name, icon: Icon }) => {
              const c = now[id]
              const checking = busy.includes(id)
              const { x, y } = map.points[id]
              const uses = LINKS.filter(([from]) => from === id).map(([, to]) => nameOf(to))
              return (
                <li key={id} style={{ left: x, top: y }}>
                  <button type="button" className="so-node" data-status={c?.status} data-busy={checking || undefined} aria-expanded={open === id} aria-controls={`so-${id}`} onClick={() => onOpen(id)}>
                    <span className="so-dial">
                      <svg viewBox={`0 0 ${R * 2} ${R * 2}`} aria-hidden>
                        <circle cx={R} cy={R} r={R - 3} className="track" />
                        {c?.ms != null ? <circle cx={R} cy={R} r={R - 3} className="level" strokeDasharray={`${Math.max(0.02, Math.min(1, c.ms / DEGRADED_MS)) * CIRCLE} ${CIRCLE}`} /> : null}
                        <circle cx={R} cy={R} r={R - 3} className="sweep" strokeDasharray={`${CIRCLE * 0.18} ${CIRCLE}`} />
                      </svg>
                      <Icon aria-hidden />
                    </span>
                    <span className="so-label">
                      <strong>{name}</strong>
                      <span className="so-ms">{c?.ms != null ? `${c.ms} ms` : 'No time'}</span>
                      <span className="so-state"><Mark status={c?.status} />{stateText(c, checking)}</span>
                      {uses.length ? <span className="sr-only">Uses {uses.join(', ')}</span> : null}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      ) : null}
    </div>
  )
}
