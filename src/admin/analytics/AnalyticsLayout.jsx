import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { ChevronDown, PanelLeft, X } from 'lucide-react'
import { useStore } from '../store'
import { Dialog } from '../ui'
import { useWidth } from '../useWidth'
import { buildModel, slice, sliceBefore } from './data'
import SectionIcon from './icons'
import { pageAt, pathOf, SECTIONS } from './nav'
import { AnalyticsContext, useView } from './useAnalytics'
import './analytics.css'

const PAGE = {
  '': lazy(() => import('./Overview')), traffic: lazy(() => import('./Traffic')), pages: lazy(() => import('./Pages')), audience: lazy(() => import('./Audience')),
  acquisition: lazy(() => import('./Acquisition')), devices: lazy(() => import('./Devices')), engagement: lazy(() => import('./Engagement')),
  geography: lazy(() => import('./Geography')), realtime: lazy(() => import('./Realtime')), reports: lazy(() => import('./Reports')),
}

function Links({ here, onPick, marker }) {
  return SECTIONS.map(({ title, items }) => (
    <nav key={title} aria-label={`Analytics: ${title}`}>
      <h2>{title}</h2>
      {items.map(({ id, label }) => (
        <Link key={id} to={pathOf(id)} title={label} aria-current={id === here ? 'page' : undefined} onClick={onPick}>
          {id === here ? <motion.span layoutId={marker} className="on" transition={{ type: 'spring', stiffness: 520, damping: 42 }} /> : null}<SectionIcon id={id} /><span className="label">{label}</span>
        </Link>
      ))}
    </nav>
  ))
}

/* An unknown address is sent on before the layout mounts: its width can only be read once it is on the page. */
export default function AnalyticsLayout() {
  const here = pageAt(useLocation().pathname)
  return here ? <Layout here={here} /> : <Navigate to={pathOf('')} replace />
}

function Layout({ here }) {
  const { db, loading, failed, prefs, setPref, reload } = useStore()
  const view = useView()
  const [box, width] = useWidth()
  const [drawer, setDrawer] = useState(false)
  const [updated, setUpdated] = useState(() => Date.now())
  const [refreshing, setRefreshing] = useState(false)

  const refresh = useCallback(async () => {
    setRefreshing(true)
    await reload(['visits', 'siteEvents'])
    setRefreshing(false)
    setUpdated(Date.now())
  }, [reload])
  /* New visits every minute while the page is in view. Realtime asks more often. */
  useEffect(() => {
    const every = setInterval(() => { if (!document.hidden) refresh() }, 60_000)
    return () => clearInterval(every)
  }, [refresh])

  const model = useMemo(() => {
    const titles = new Map(db.projects.map((p) => [String(p.id), p.title]))
    return buildModel(db.visits, db.siteEvents, (id) => titles.get(String(id)) ?? 'A deleted project')
  }, [db.visits, db.siteEvents, db.projects])
  const { range, compare, filters } = view
  const { from, to, days } = range
  const now = useMemo(() => slice(model, { from, to }, filters), [model, from, to, filters])
  const prev = useMemo(() => (compare ? sliceBefore(model, { from, days }, filters) : null), [model, from, days, filters, compare])
  const value = useMemo(() => ({ ...view, model, now, prev, refresh, refreshing, updated }), [view, model, now, prev, refresh, refreshing, updated])

  /* Wide: as you left it. Middling: icons only. Narrow: a button that opens a drawer. */
  const size = width >= 900 ? 'wide' : width >= 620 ? 'icons' : 'drawer'
  const small = size === 'icons' || prefs.analyticsNav === 'icons'
  const Page = PAGE[here.id]

  return (
    <AnalyticsContext.Provider value={value}>
      <div className="an" ref={box} data-nav={size === 'drawer' ? 'drawer' : small ? 'icons' : 'wide'}>
        {size === 'drawer' ? (
          <button type="button" className="an-open" aria-haspopup="dialog" onClick={() => setDrawer(true)}><SectionIcon id={here.id} />{here.label}<span className="sr-only">, open analytics pages</span><ChevronDown aria-hidden /></button>
        ) : (
          <aside className="an-side">
            <div className="an-side-in">
              <Links here={here.id} marker="an-on" />
              {size === 'wide' ? (
                <button type="button" className="an-fold" aria-expanded={!small} onClick={() => setPref({ analyticsNav: small ? 'wide' : 'icons' })}><PanelLeft aria-hidden /><span className="label">{small ? 'Expand' : 'Collapse'}</span></button>
              ) : null}
            </div>
          </aside>
        )}
        <div className="an-main">
          {failed.visits ? (
            <div className="an-alert" role="alert"><p><strong>Visits could not be loaded.</strong> {db.visits.length ? 'These are the last ones received.' : `The database said: ${failed.visits}`}</p><button type="button" className="btn" onClick={refresh}>Try again</button></div>
          ) : null}
          {width && !(loading && !db.visits.length) ? (
            <Suspense fallback={<LoadingState />}>
              <motion.div key={here.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18 }}>
                <Routes><Route path="*" element={<Page />} /></Routes>
              </motion.div>
            </Suspense>
          ) : <LoadingState />}
        </div>
        {drawer ? (
          <Dialog label="Analytics pages" className="an-drawer" onClose={() => setDrawer(false)}>
            <header><Link to={pathOf('')} onClick={() => setDrawer(false)}>Analytics</Link><button type="button" className="icon-btn" aria-label="Close" onClick={() => setDrawer(false)}><X /></button></header>
            <Links here={here.id} marker="an-on-drawer" onPick={() => setDrawer(false)} />
          </Dialog>
        ) : null}
      </div>
    </AnalyticsContext.Provider>
  )
}

function LoadingState() {
  return <div className="an-loading" role="status"><span className="sr-only">Loading visits</span><div className="skeleton" /><div className="skeleton" /><div className="skeleton" /></div>
}
