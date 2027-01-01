import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Archive, ArchiveRestore, Pin } from 'lucide-react'
import { notices } from './insights'
import { useStore } from './store'
import { Ago, Empty, PageHead, Segmented } from './ui'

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
