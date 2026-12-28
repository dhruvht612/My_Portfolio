import EmptyState from './EmptyState'
import { useAdminCrud } from '../../hooks/useAdminCrud'

/** Crashes reported by visitors' browsers (src/lib/reportError.js). */
export default function SiteErrors() {
  const { rows, loading, error, remove } = useAdminCrud('client_errors', { column: 'created_at', ascending: false })

  if (loading) return <p className="text-sm text-slate-400">Loading errors…</p>
  if (error) return <EmptyState title="Could not load site errors" message={error.message} />
  if (!rows.length) return <EmptyState title="No site errors" message="Crashes in visitors' browsers will show up here." />
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="break-words text-sm font-medium text-red-200">{r.message}</p>
              <p className="mt-1 text-xs text-slate-400">
                {new Date(r.created_at).toLocaleString()} · {r.path} · {r.source}
              </p>
            </div>
            <button type="button" onClick={() => remove(r.id).catch(() => {})} className="shrink-0 text-xs text-slate-300 hover:underline" aria-label={`Delete error: ${r.message}`}>
              Delete
            </button>
          </div>
          <details className="mt-2 text-xs text-slate-400">
            <summary className="cursor-pointer">Details</summary>
            <pre className="mt-2 overflow-auto whitespace-pre-wrap break-words">{r.stack || 'No stack trace'}{'\n\n'}{r.user_agent}</pre>
          </details>
        </li>
      ))}
    </ul>
  )
}
