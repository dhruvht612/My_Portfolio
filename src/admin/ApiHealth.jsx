import { useCallback, useEffect, useState } from 'react'
import { CircleAlert, CircleCheck, CircleDashed, CircleX, RefreshCw } from 'lucide-react'
import { checkEndpoint, ENDPOINTS, summary } from './endpoints'
import { Ago, Panel } from './ui'

const ICONS = { ok: CircleCheck, warn: CircleAlert, setup: CircleDashed, down: CircleX }

export default function ApiHealth() {
  const [results, setResults] = useState(null)
  const [at, setAt] = useState(null)
  const [busy, setBusy] = useState(true)
  const load = useCallback(() => Promise.all(ENDPOINTS.map(([, url]) => checkEndpoint(url))).then((r) => {
    setResults(r)
    setAt(new Date().toISOString())
    setBusy(false)
  }), [])
  useEffect(() => { load() }, [load])

  return (
    <Panel
      title="API health"
      sub={<span role="status">{busy ? 'Checking' : <>{summary(results)}, checked <Ago at={at} /></>}</span>}
      action={<button type="button" className="btn small" disabled={busy} onClick={() => { setBusy(true); load() }}><RefreshCw aria-hidden />Check again</button>}
    >
      <ul className="api-health" aria-busy={busy}>
        {ENDPOINTS.map(([name, , about], i) => {
          const r = results?.[i]
          const Icon = ICONS[r?.state] ?? CircleDashed
          return (
            <li key={name} data-state={r?.state}>
              <strong>{name}</strong>
              <span className="api-state"><Icon aria-hidden />{r?.label ?? 'Checking'}</span>
              <span className="api-note">{r?.note || about}</span>
              <span className="api-note">{r?.ms != null ? <span className="api-ms">{r.ms} ms</span> : null}{r?.dataAt ? <>Data <Ago at={r.dataAt} /></> : null}</span>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}
