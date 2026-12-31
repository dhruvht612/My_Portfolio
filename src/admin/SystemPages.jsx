import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Archive, ArchiveRestore, Pin } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { BackdropPicker } from './Backdrop'
import Fields from './Fields'
import { notices } from './insights'
import { resetAll } from './layouts'
import { useStore } from './store'
import ThemePicker from './ThemePicker'
import TwoFactorCard from './TwoFactorCard'
import { Ago, Empty, PageHead, Panel, Segmented } from './ui'

export function Logs() {
  const { db, failed, reload, remove } = useStore()
  useEffect(() => { reload(['errors']) }, [reload])
  return (
    <>
      <PageHead title="Logs" sub="Errors from visitors' browsers, newest first" />
      {failed.errors ? <Empty title="Errors could not be loaded">{failed.errors}</Empty> : db.errors.length ? (
        <ul className="panel table">
          {db.errors.map((e) => (
            <li key={e.id} className="log">
              <div className="txt">
                <strong>{e.message}</strong>
                <span>{[e.path && `On ${e.path}`, e.source && `caught by ${e.source}`].filter(Boolean).join(', ')} <Ago at={e.at} /></span>
                <details><summary>Details</summary><pre>{[e.stack || 'No stack trace', e.agent].filter(Boolean).join('\n\n')}</pre></details>
              </div>
              <button type="button" className="btn" onClick={() => remove('errors', [e.id], 'Error')}>Delete</button>
            </li>
          ))}
        </ul>
      ) : <Empty title="No errors">If a page crashes for a visitor, it will show up here.</Empty>}
    </>
  )
}

export function Notifications() {
  const { db, noticeState, toggleNotice } = useStore()
  const [show, setShow] = useState('inbox')
  const has = (list, n) => noticeState[list].includes(n.id)
  const all = notices(db)
  const list = all
    .filter((n) => ({ inbox: !has('archived', n), unread: !has('archived', n) && !has('read', n), pinned: has('pinned', n), archived: has('archived', n) })[show])
    .sort((a, b) => has('pinned', b) - has('pinned', a))
  const open = all.filter((n) => !has('archived', n) && !has('read', n))
  return (
    <>
      <PageHead title="Notifications" sub="Built from your messages, errors and drafts">
        <button type="button" className="btn" disabled={!open.length} onClick={() => open.forEach((n) => toggleNotice('read', n.id, true))}>Mark all as read</button>
      </PageHead>
      <div className="toolbar"><Segmented label="Show" value={show} onChange={setShow} options={[['inbox', 'Inbox'], ['unread', 'Unread'], ['pinned', 'Pinned'], ['archived', 'Archived']]} /></div>
      {list.length ? (
        <ul className="panel table">
          {list.map((n) => (
            <li key={n.id}>
              <Link className="row" to={n.to} onClick={() => toggleNotice('read', n.id, true)}>
                <span className={`unread ${has('read', n) ? '' : 'on'}`} aria-hidden />
                <span className="txt"><strong className={has('read', n) ? 'light' : ''}>{n.title}</strong><span>{n.detail}</span></span><Ago at={n.at} />
              </Link>
              <span className="row-tools">
                <button type="button" className="icon-btn" aria-pressed={has('pinned', n)} aria-label={`Pin: ${n.title}, ${n.detail}`} onClick={() => toggleNotice('pinned', n.id, !has('pinned', n))}><Pin /></button>
                <button type="button" className="icon-btn" aria-label={`${has('archived', n) ? 'Move to inbox' : 'Archive'}: ${n.title}, ${n.detail}`} onClick={() => toggleNotice('archived', n.id, !has('archived', n))}>{has('archived', n) ? <ArchiveRestore /> : <Archive />}</button>
              </span>
            </li>
          ))}
        </ul>
      ) : <Empty title="Nothing here">New messages, page errors and unpublished drafts will be listed on this page.</Empty>}
    </>
  )
}

export function Settings() {
  const { db, failed, prefs, setPref, patch, toast } = useStore()
  const setFlag = async (f, enabled) => { if (await patch('flags', [f.id], { enabled })) toast(`${f.label}: ${enabled ? 'on' : 'off'}`) }
  return (
    <>
      <PageHead title="Settings" sub="Changes save as you make them" />
      <div className="stack form">
        <Panel title="Public site" sub="Visitors see changes the next time they load a page.">
          {db.flags.map((f) => <label key={f.id} className="switch"><span>{f.label}</span><input type="checkbox" role="switch" checked={f.enabled} onChange={(e) => setFlag(f, e.target.checked)} /></label>)}
          {db.flags.length ? null : <p className="muted">{failed.flags ? `These settings could not be loaded. ${failed.flags}` : 'There are no site settings yet.'}</p>}
        </Panel>
        <Panel title="Theme" sub="Colours, type and shape of the whole admin. Only affects this browser."><ThemePicker /></Panel>
        <Panel title="Background" sub="Shown behind every admin page. Only affects this browser."><BackdropPicker /></Panel>
        <Panel title="Appearance" sub="Only affects this browser.">
          <div className="line"><span>Row spacing</span><Segmented label="Row spacing" value={prefs.density} onChange={(density) => setPref({ density })} options={[['comfortable', 'Comfortable'], ['compact', 'Compact']]} /></div>
          <div className="line"><span>Motion</span><Segmented label="Motion" value={prefs.motion} onChange={(motion) => setPref({ motion })} options={[['system', 'Match system'], ['reduced', 'Reduced']]} /></div>
          <label className="switch"><span>Start with the sidebar collapsed</span><input type="checkbox" role="switch" checked={prefs.collapsed} onChange={(e) => setPref({ collapsed: e.target.checked })} /></label>
          <div className="line"><span>Dashboard layouts</span><button type="button" className="btn" onClick={() => toast('Dashboard layouts reset', resetAll())}>Reset</button></div>
        </Panel>
      </div>
    </>
  )
}

export function Account() {
  const { toast, complain } = useStore()
  const [user, setUser] = useState(null)
  const [account, setAccount] = useState({ name: '', email: '' })
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let live = true
    supabase.auth.getUser().then(({ data, error }) => {
      if (!live) return
      if (error) { complain(error, 'Your account could not be loaded.'); return }
      setUser(data.user)
      setAccount({ name: data.user.user_metadata?.full_name ?? '', email: data.user.email ?? '' })
    })
    return () => { live = false }
  }, [complain])

  const save = async (e) => {
    e.preventDefault()
    setBusy(true)
    const email = account.email.trim()
    const moved = email !== user.email
    const { data, error } = await supabase.auth.updateUser({ data: { full_name: account.name.trim() }, ...(moved && { email }) })
    setBusy(false)
    if (error) { complain(error, 'Your account could not be saved.'); return }
    setUser(data.user)
    toast(moved ? 'Check your inbox to confirm the new email' : 'Account saved')
  }
  return (
    <>
      <PageHead title="Account profile" sub="How you sign in to this admin" />
      <div className="stack form">
        <Panel title="Sign-in details">
          <form onSubmit={save}>
            <Fields fields={[['name', 'Name', 'half'], ['email', 'Email', 'half']]} value={account} onChange={setAccount} />
            <div className="actions"><button className="btn primary" disabled={!user || busy || !account.email.trim()}>{busy ? 'Saving' : 'Save changes'}</button></div>
          </form>
        </Panel>
        <TwoFactorCard />
        <Panel title="This session" sub={user?.last_sign_in_at ? <>Signed in <Ago at={user.last_sign_in_at} /></> : 'Signed in on this browser.'}>
          <button type="button" className="btn" onClick={() => supabase.auth.signOut()}>Log out</button>
        </Panel>
      </div>
    </>
  )
}
