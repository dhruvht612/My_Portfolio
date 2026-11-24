import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { formatDay } from '../../lib/github'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const LONG = { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }
const plural = (n) => `${n === 0 ? 'No' : n} contribution${n === 1 ? '' : 's'}`

/* GitHub's calendar, laid out as seven weekday rows that share one column
   template (a column per week). Exposed as an ARIA grid with a roving tab
   stop: the whole year is one Tab away and the arrow keys walk it. Remount
   (key) it for new data so the tab stop starts on the latest day. */
export default function GithubHeatmap({ days, label }) {
  const scrollRef = useRef(null)
  const gridRef = useRef(null)
  const [active, setActive] = useState(days.length - 1)
  const [tip, setTip] = useState(null)

  const { rows, months, cols } = useMemo(() => {
    const offset = days.length ? new Date(`${days[0].date}T00:00:00Z`).getUTCDay() : 0
    const cells = days.map((d, i) => ({ ...d, i, col: Math.floor((i + offset) / 7), row: (i + offset) % 7 }))
    const months = []
    for (const c of cells) {
      if (!(c.date.endsWith('-01') || c.i === 0)) continue
      if (months.length && c.col - months.at(-1).col < 3) months.pop() /* a stub month at the edge would collide */
      months.push({ col: c.col, name: formatDay(c.date, { month: 'short' }) })
    }
    return { rows: WEEKDAYS.map((_, r) => cells.filter((c) => c.row === r)), months, cols: (cells.at(-1)?.col ?? 0) + 1 }
  }, [days])

  /* the latest weeks are what matters: start scrolled to the end on narrow screens */
  useLayoutEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [days])

  const focusCell = (i) => {
    const n = Math.max(0, Math.min(days.length - 1, i))
    setActive(n)
    gridRef.current?.querySelector(`[data-i="${n}"]`)?.focus()
  }
  const onKeyDown = (e) => {
    const step = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[e.key]
    if (step) focusCell(active + step)
    else if (e.key === 'Home') focusCell(0)
    else if (e.key === 'End') focusCell(days.length - 1)
    else return
    e.preventDefault()
  }
  const show = (c, el) => setTip({ c, x: el.offsetLeft + el.offsetWidth / 2, y: el.offsetTop })

  return (
    <div className="gh-cal-scroll" ref={scrollRef}>
      <div className="gh-cal" style={{ '--cols': cols }} onMouseLeave={() => setTip(null)}>
        <div className="gh-cal-line gh-cal-months" aria-hidden="true">
          {months.map((m) => (
            <span key={`${m.col}${m.name}`} style={{ gridColumn: m.col + 2 }}>{m.name}</span>
          ))}
        </div>
        <div role="grid" aria-label={label} ref={gridRef} onKeyDown={onKeyDown}>
          {rows.map((row, r) => (
            <div role="row" key={r} className="gh-cal-line">
              <span className="gh-cal-wd" aria-hidden="true">{r % 2 ? WEEKDAYS[r] : ''}</span>
              {row.map((c) => (
                <span
                  key={c.date}
                  role="gridcell"
                  data-i={c.i}
                  data-level={c.level}
                  tabIndex={c.i === active ? 0 : -1}
                  aria-label={`${plural(c.count)} on ${formatDay(c.date, LONG)}`}
                  className="gh-day"
                  style={{ gridColumn: c.col + 2 }}
                  onFocus={(e) => { setActive(c.i); show(c, e.currentTarget) }}
                  onBlur={() => setTip(null)}
                  onMouseEnter={(e) => show(c, e.currentTarget)}
                />
              ))}
            </div>
          ))}
        </div>
        {tip ? (
          <span className="gh-tip" style={{ left: tip.x, top: tip.y }} aria-hidden="true">
            <b>{plural(tip.c.count)}</b> {formatDay(tip.c.date, LONG)}
          </span>
        ) : null}
      </div>
    </div>
  )
}
