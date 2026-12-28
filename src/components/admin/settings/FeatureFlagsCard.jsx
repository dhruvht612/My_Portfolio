import EmptyState from '../EmptyState'
import { useAdminCrud } from '../../../hooks/useAdminCrud'

/** Live switches for the public site: `flags` in PortfolioContext reads the same rows. */
export default function FeatureFlagsCard() {
  const { rows, loading, error, update } = useAdminCrud('feature_flags', { column: 'id', ascending: true })

  return (
    <section className="admin-card-premium space-y-3 p-5" aria-labelledby="flags-title">
      <h2 id="flags-title" className="text-lg font-semibold text-slate-50">Feature flags</h2>
      <p className="text-sm text-slate-400">Changes reach visitors on their next page load, with no deploy.</p>
      {error ? <EmptyState title="Could not load flags" message={error.message} /> : null}
      {rows.map((f) => (
        <label key={f.id} className="flex cursor-pointer items-center gap-3 rounded-xl border border-white/10 px-4 py-3">
          <input
            type="checkbox"
            className="h-4 w-4"
            checked={f.enabled}
            disabled={loading}
            onChange={(e) => update(f.id, { enabled: e.target.checked }).catch(() => {})}
          />
          <span className="text-sm text-slate-200">{f.description || f.id}</span>
        </label>
      ))}
    </section>
  )
}
