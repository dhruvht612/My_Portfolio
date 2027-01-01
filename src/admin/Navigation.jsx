import { useMemo } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Award, Bell, Briefcase, ChevronDown, FileText, FolderGit2, Keyboard, LogOut, Menu as MenuIcon, Plus, Search, Settings, UserRound, X } from 'lucide-react'
import { pageAt } from './analytics/nav'
import { ALL_NAV, NAV } from './config'
import { notices, recommendations } from './insights'
import { supabase } from '../lib/supabase'
import QuickSettings from './settings/QuickSettings'
import { useStore } from './store'
import { Ago, Menu } from './ui'

/* Layout from Watermelon UI "navigation-7" (registry.watermelon.sh/r/navigation-7.json): a floating
   pill whose menu button opens a four-column panel. Rebuilt on this folder's Menu and tokens,
   because the original needs shadcn, Radix and Tailwind 4. */

function Crumbs() {
  const pathname = useLocation().pathname.replace(/\/+$/, '')
  if (pathname === '/admin') return <p className="crumbs"><strong>Dashboard</strong></p>
  const page = ALL_NAV.filter((n) => pathname === n.to || pathname.startsWith(`${n.to}/`)).at(-1)
  const deeper = page && pathname !== page.to
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      <Link to="/admin">Dashboard</Link><span aria-hidden>/</span>
      {deeper ? <><Link to={page.to}>{page.label}</Link><span aria-hidden>/</span><strong aria-current="page">{pageAt(pathname)?.label ?? (pathname.endsWith('/new') ? 'New post' : 'Edit post')}</strong></> : <strong aria-current="page">{page?.label}</strong>}
    </nav>
  )
}

function Group({ title, items, unread }) {
  return (
    <nav aria-label={`${title} pages`}>
      <h3>{title}</h3>
      {items.map(({ to, label, end }) => (
        <NavLink key={to} to={to} end={end}>
          {label}
          {label === 'Messages' && unread ? <span className="count">{unread}<span className="sr-only"> unread</span></span> : null}
        </NavLink>
      ))}
    </nav>
  )
}

function Panel() {
  const { db, openEditor } = useStore()
  const navigate = useNavigate()
  const top = useMemo(() => recommendations(db)[0], [db])
  const unread = db.messages.filter((m) => m.unread).length
  const [primary, ...rest] = NAV
  return (
    <div className="mega-grid">
      <div>
        <span className="mega-icon" aria-hidden><Plus /></span>
        <h3>Create</h3>
        <p>Add something new to your portfolio.</p>
        <div className="chips">
          <button type="button" onClick={() => openEditor('projects')}><FolderGit2 aria-hidden />Project</button>
          <button type="button" onClick={() => navigate('/admin/blog/new')}><FileText aria-hidden />Post</button>
          <button type="button" onClick={() => openEditor('certifications')}><Award aria-hidden />Certification</button>
          <button type="button" onClick={() => openEditor('experiences')}><Briefcase aria-hidden />Experience</button>
        </div>
      </div>
      <div><Group {...primary} unread={unread} /></div>
      <div>{rest.map((g) => <Group key={g.title} {...g} />)}</div>
      <div>
        <h3>Suggested next</h3>
        {top ? (
          <Link to={top.to} className="mega-card">
            <strong>{top.text}</strong>
            <span>Raises portfolio health by {top.points < 1 ? top.points.toFixed(1) : Math.round(top.points)} {Math.round(top.points) === 1 ? 'point' : 'points'}</span>
          </Link>
        ) : <p>Every check passes.</p>}
      </div>
    </div>
  )
}

export default function Navigation({ openPalette, openShortcuts }) {
  const { db, noticeState } = useStore()
  const waiting = useMemo(() => notices(db).filter((n) => !noticeState.read.includes(n.id) && !noticeState.archived.includes(n.id)), [db, noticeState])

  return (
    <header className="topbar">
      <div className="navpill">
        <Menu label="All pages" className="icon-btn nav-toggle" panelClass="mega" trigger={<><MenuIcon aria-hidden /><X aria-hidden /></>}>
          <Panel />
        </Menu>
        <Crumbs />
        <button type="button" className="searchbox" onClick={openPalette}>
          <Search aria-hidden /><span>Search or create</span><kbd>Ctrl K</kbd>
        </button>
        <QuickSettings />
        <Menu
          label={`Notifications, ${waiting.length} unread`} className="icon-btn" panelClass="wide"
          trigger={<><Bell aria-hidden />{waiting.length ? <span className="dot" /> : null}</>}
        >
          {waiting.length ? waiting.slice(0, 5).map((n) => (
            <Link key={n.id} to={n.to} className="notice-link"><strong>{n.title}</strong><span><Ago at={n.at} /></span></Link>
          )) : <p className="menu-note">Nothing new.</p>}
          <hr />
          <Link to="/admin/notifications">All notifications</Link>
        </Menu>
        <Menu label="Account menu" className="account-btn" trigger={<>{db.profile.photo ? <img className="avatar" src={db.profile.photo} alt="" /> : <UserRound className="avatar" aria-hidden />}<ChevronDown aria-hidden /></>}>
          <p className="menu-note"><strong>{db.profile.name}</strong><span>Signed in</span></p>
          <hr />
          <Link to="/admin/account"><UserRound aria-hidden />Account profile</Link>
          <Link to="/admin/settings"><Settings aria-hidden />Settings</Link>
          <button type="button" onClick={openShortcuts}><Keyboard aria-hidden />Keyboard shortcuts</button>
          <hr />
          <button type="button" onClick={() => supabase.auth.signOut({ scope: 'local' })}><LogOut aria-hidden />Log out</button>
        </Menu>
      </div>
    </header>
  )
}
