import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import remarkGfm from 'remark-gfm'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { TYPES } from './config'
import Fields from './Fields'
import { same } from './rows'
import { useStore } from './store'
import { Ago, Confirm, Empty, PageHead, Panel, Segmented } from './ui'

const Markdown = lazy(() => import('react-markdown'))

export function Blog() {
  const { db } = useStore()
  const [show, setShow] = useState('all')
  const list = db.blog.filter((b) => show === 'all' || b.published === (show === 'published'))
  return (
    <>
      <PageHead title="Blog" sub={`${db.blog.filter((b) => b.published).length} published, ${db.blog.filter((b) => !b.published).length} in draft`}>
        <Link className="btn primary" to="/admin/blog/new"><Plus aria-hidden />New post</Link>
      </PageHead>
      <div className="toolbar"><Segmented label="Show" value={show} onChange={setShow} options={[['all', 'All'], ['published', 'Published'], ['draft', 'Drafts']]} /></div>
      {list.length ? (
        <ul className="panel table">
          {list.map((b) => (
            <li key={b.id}><Link className="row" to={`/admin/blog/edit/${b.id}`}><span className="txt"><strong>{b.title}</strong><span>{b.excerpt || 'No excerpt'}</span></span><Ago at={b.at} /><span className={`state ${b.published ? 'done' : ''}`}>{b.published ? 'Published' : 'Draft'}</span></Link></li>
          ))}
        </ul>
      ) : <Empty title="No posts here">Drafts and published posts will be listed on this page.</Empty>}
    </>
  )
}

export function BlogEditor() {
  const { id } = useParams()
  const { db } = useStore()
  const post = db.blog.find((b) => b.id === id)
  if (id && !post) return <><PageHead title="Post not found" /><Empty title="This post no longer exists"><Link className="btn" to="/admin/blog">All posts</Link></Empty></>
  return <PostForm key={id || 'new'} post={post} />
}

const POST_KEYS = TYPES.blog.fields.map(([key]) => key)
const AUTOSAVE_MS = 30_000
const BLANK = { title: '', slug: '', excerpt: '', content: '', image: '', tags: [], published: false }

function PostForm({ post }) {
  const { save, remove, toast } = useStore()
  const navigate = useNavigate()
  const [base, setBase] = useState(post)
  const [draft, setDraft] = useState(post || BLANK)
  const [view, setView] = useState('write')
  const [error, setError] = useState('')
  const [failure, setFailure] = useState(null)
  const [busy, setBusy] = useState(false)
  const [autosaved, setAutosaved] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const dirty = POST_KEYS.some((k) => !same(draft[k], (base || BLANK)[k]))

  /** Resolves to the stored post, or nothing when it was not saved. */
  const write = async (published) => {
    if (busy) return undefined
    setBusy(true)
    setFailure(null)
    try {
      const stored = await save('blog', { ...draft, title: draft.title.trim(), published }, base, Boolean(failure?.fields))
      setBase(stored)
      /* Keeps what was typed while it was saving. */
      setDraft((d) => ({ ...d, id: stored.id, slug: d.slug === draft.slug ? stored.slug : d.slug, title: d.title === draft.title ? stored.title : d.title, published: stored.published, publishedAt: stored.publishedAt }))
      return stored
    } catch (err) {
      setFailure(err)
      return undefined
    } finally {
      setBusy(false)
    }
  }
  const store = async (published) => {
    const problem = !draft.title.trim() ? 'Enter a title to save this.' : published && !draft.content.trim() ? 'Write something before publishing.' : ''
    setError(problem)
    if (problem) { setView('write'); return }
    const was = Boolean(base?.published)
    const stored = await write(published)
    if (!stored) return
    toast(published === was ? (published ? 'Changes saved' : 'Draft saved') : published ? 'Published' : 'Unpublished')
    if (!post) navigate(`/admin/blog/edit/${stored.id}`, { replace: true })
  }

  /* Saved drafts only: a published post changes when you say so. */
  const auto = useRef(null)
  useEffect(() => { auto.current = () => { if (base && !base.published && dirty && draft.title.trim() && !failure && !document.hidden) write(false).then((ok) => ok && setAutosaved(new Date().toISOString())) } })
  useEffect(() => {
    const id = setInterval(() => auto.current(), AUTOSAVE_MS)
    return () => clearInterval(id)
  }, [])
  return (
    <form onSubmit={(e) => { e.preventDefault(); store(true) }}>
      <PageHead title={post ? 'Edit post' : 'New post'} sub={draft.published ? 'Published' : 'Draft'}>
        <Segmented label="View" value={view} onChange={setView} options={[['write', 'Write'], ['preview', 'Preview']]} />
      </PageHead>
      <div className="form">
        <Panel>
          {view === 'write' ? <Fields fields={TYPES.blog.fields} value={draft} onChange={setDraft} errors={error && !draft.title.trim() ? { title: error } : {}} /> : (
            <article className="prose">
              <h2>{draft.title || 'Untitled'}</h2>
              <Suspense fallback={<div className="skeleton" style={{ height: 120 }} />}><Markdown remarkPlugins={[remarkGfm]}>{draft.content || 'Nothing written yet.'}</Markdown></Suspense>
            </article>
          )}
        </Panel>
      </div>
      <div className="savebar">
        {post ? <button type="button" className="btn quiet" onClick={() => setDeleting(true)}>Delete</button> : null}
        <span className={failure || error ? 'field-error push' : 'muted push'} role="status">{failure?.message || error || (busy ? 'Saving' : dirty ? 'Unsaved changes' : autosaved ? <>Draft saved <Ago at={autosaved} /></> : '')}</span>
        <button type="button" className="btn" disabled={busy} onClick={() => store(false)}>{base?.published ? 'Unpublish' : 'Save draft'}</button>
        <button className="btn primary" disabled={busy}>{base?.published ? 'Save changes' : 'Publish'}</button>
      </div>
      {deleting ? <Confirm title="Delete this post?" body="You can undo this for 10 seconds." action="Delete" onClose={() => setDeleting(false)} onConfirm={() => { remove('blog', [post.id], post.title); navigate('/admin/blog') }} /> : null}
    </form>
  )
}

export function Messages() {
  const { db, patch, remove, reload } = useStore()
  const [params, setParams] = useSearchParams()
  const [show, setShow] = useState('all')
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const list = db.messages.filter((m) => (show === 'all' || m.unread === (show === 'unread')) && `${m.name} ${m.email} ${m.text}`.toLowerCase().includes(q))
  const openId = params.get('id')
  const open = db.messages.find((m) => m.id === openId)
  const unread = db.messages.filter((m) => m.unread).length
  const choose = (m) => setParams({ id: m.id }, { replace: true })
  useEffect(() => { reload(['messages']) }, [reload])
  useEffect(() => { if (openId) patch('messages', [openId], { unread: false }) }, [openId, patch])

  return (
    <>
      <PageHead title="Messages" sub={unread ? `${unread} unread` : 'Nothing unread'} />
      <div className="toolbar"><Segmented label="Show" value={show} onChange={setShow} options={[['all', 'All'], ['unread', 'Unread'], ['read', 'Read']]} /><input type="search" aria-label="Search messages" placeholder="Search messages" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
      {db.messages.length ? (
        <div className="mail">
          {list.length ? (
            <ul className="panel table">
              {list.map((m) => (
                <li key={m.id} className={m === open ? 'is-picked' : ''}>
                  <button type="button" className="row" aria-current={m === open || undefined} onClick={() => choose(m)}>
                    <span className={`unread ${m.unread ? 'on' : ''}`} aria-hidden />
                    <span className="txt"><strong className={m.unread ? '' : 'light'}>{m.name}{m.unread ? <span className="sr-only"> (unread)</span> : null}</strong><span>{m.text}</span></span>
                    <Ago at={m.at} />
                  </button>
                </li>
              ))}
            </ul>
          ) : <Empty title="No messages match" />}
          <Panel className="letter">
            {open ? (
              <article>
                <header><h2>{open.name}</h2><p className="muted">{open.email}, <Ago at={open.at} /></p></header>
                <p>{open.text}</p>
                <div className="actions">
                  <a className="btn primary" href={`mailto:${open.email}`}>Reply by email</a>
                  <button type="button" className="btn" onClick={() => patch('messages', [open.id], { unread: !open.unread })}>Mark as {open.unread ? 'read' : 'unread'}</button>
                  <button type="button" className="btn quiet" onClick={() => remove('messages', [open.id], 'Message')}>Delete</button>
                </div>
              </article>
            ) : <Empty title="Choose a message">It opens here and is marked as read.</Empty>}
          </Panel>
        </div>
      ) : <Empty title="No messages">Anything sent through your contact form will appear here.</Empty>}
    </>
  )
}
