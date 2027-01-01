import { useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate, useOutlet } from 'react-router-dom'
import { motion } from 'framer-motion'
import { BASE as ANALYTICS } from './analytics/nav'
import Backdrop from './Backdrop'
import CommandPalette from './CommandPalette'
import { ALL_NAV, NAV, SHORTCUTS } from './config'
import LiquidGlassExpandableSidebar from './GlassSidebar'
import Editor from './Editor'
import Navigation from './Navigation'
import { isHome, openingPage, rememberPage } from './prefs'
import AppearancePreview, { TrialBar } from './settings/Preview'
import { useStore } from './store'
import { Dialog, Empty, PageHead, Toasts } from './ui'


function GlassNav() {
  const { db, prefs, setPref } = useStore()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const unread = db.messages.filter((m) => m.unread).length
  const groups = useMemo(() => NAV.map((g) => ({
    label: g.title,
    items: g.items.map(({ to, label, icon: Icon }) => ({ id: to, href: to, label, icon: <Icon />, badge: label === 'Messages' && unread ? `${unread} unread` : undefined })),
  })), [unread])
  const active = ALL_NAV.filter((n) => pathname === n.to || (!n.end && pathname.startsWith(`${n.to}/`))).at(-1)
  const { name, photo } = db.profile
  return (
    <div className="glass-side">
      <LiquidGlassExpandableSidebar
        groups={groups} activeId={active?.to} brand="Portfolio admin"
        account={{ name, detail: 'Account profile', initials: photo ? <img src={photo} alt="" /> : name.split(' ').map((w) => w[0]).join('').slice(0, 2), href: '/admin/account' , id: '/admin/account' }}
        expanded={!prefs.collapsed} onExpandedChange={(open) => setPref({ collapsed: !open })}
        motion={prefs.motion !== 'reduced'}
        onNavigate={(item, e) => { e.preventDefault(); navigate(item.href) }}
      />
    </div>
  )
}

/** Opening /admin, or signing in, goes to the page chosen in Settings. After that /admin is the dashboard. */
export default function Shell() {
  const { prefs } = useStore()
  const { pathname } = useLocation()
  const [opening, setOpening] = useState(() => (isHome(pathname) ? openingPage(prefs) : null))
  if (opening && !isHome(opening) && isHome(pathname)) return <Navigate to={opening} replace />
  return <Frame onOpen={() => setOpening(null)} />
}

function Frame({ onOpen }) {
  const { prefs, setPref, loading, blocked, failed, reload } = useStore()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const outlet = useOutlet()
  const [overlay, setOverlay] = useState(null)
  const main = useRef(null)
  const first = useRef(true)

  useEffect(() => {
    const onKey = (e) => {
      const mod = e.ctrlKey || e.metaKey
      const key = e.key.toLowerCase()
      const typing = e.target.closest?.('input, textarea, select, [contenteditable]')
      const modalOpen = document.querySelector('dialog[open]')
      if (mod && key === 'k') { e.preventDefault(); if (!modalOpen) setOverlay('palette') }
      if (mod && key === 'b' && !typing) { e.preventDefault(); setPref({ collapsed: !prefs.collapsed }) }
      if (mod && key === '.') { e.preventDefault(); if (!modalOpen) document.querySelector('.quick-set > button').click() }
      if (mod && e.shiftKey && key === 'h') { e.preventDefault(); if (!modalOpen) navigate('/admin') }
      if (key === '?' && !typing && !modalOpen) setOverlay('shortcuts')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navigate, prefs.collapsed, setPref])

  useEffect(() => rememberPage(pathname), [pathname])
  /* Once: from here on, /admin is the dashboard. */
  const opened = useRef(onOpen)
  useEffect(() => opened.current(), [])

  /* On navigation, move focus to the new page's heading so keyboard and screen reader users land there. */
  useEffect(() => {
    if (first.current) { first.current = false; return }
    window.scrollTo(0, 0)
    main.current.querySelector('h1')?.focus({ preventScroll: true })
  }, [pathname])

  return (
    <div className={"shell"} data-backdrop={prefs.backdrop !== 'None' || undefined} data-collapsed={prefs.collapsed || undefined}>
      <a className="skip" href="#main">Skip to content</a>
      <GlassNav />
      <div className="content">
        <Navigation openPalette={() => setOverlay('palette')} openShortcuts={() => setOverlay('shortcuts')} />
        <main id="main" ref={main} tabIndex={-1}>
          {loading ? <div className="stack" role="status"><span className="sr-only">Loading your portfolio</span><div className="skeleton" style={{ height: 72 }} /><div className="skeleton" style={{ height: 420 }} /></div> : blocked.length ? (
            <>
              <PageHead title="Your portfolio could not be loaded" />
              <Empty title={failed[blocked[0]]}>Nothing has been changed. Check your connection, then try again. <button type="button" className="btn" onClick={() => reload()}>Try again</button></Empty>
            </>
          ) : (
            <motion.div key={pathname.startsWith(ANALYTICS) ? ANALYTICS : pathname} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2, ease: 'easeOut' }}>
              {outlet}
            </motion.div>
          )}
        </main>
      </div>
      {overlay === 'palette' ? <CommandPalette onClose={() => setOverlay(null)} /> : null}
      {overlay === 'shortcuts' ? (
        <Dialog label="Keyboard shortcuts" className="confirm" onClose={() => setOverlay(null)}>
          <h2>Keyboard shortcuts</h2>
          <ul className="rows">{SHORTCUTS.map(([a, b]) => <li key={a} className="line"><span>{a}</span><kbd>{b}</kbd></li>)}</ul>
          <div className="actions"><button type="button" className="btn primary" onClick={() => setOverlay(null)}>Close</button></div>
        </Dialog>
      ) : null}
      <TrialBar />
      <AppearancePreview />
      <Backdrop />
      <Editor />
      <Toasts />
    </div>
  )
}
