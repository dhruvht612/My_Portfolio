import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { ensureClient, deleteRow, fetchSingle, insertRow, listSlugs, listTable, updateRow } from '../lib/admin/queries'
import { ensureUniqueSlug, slugify } from '../lib/admin/slug'
import { useToast, useToastList } from '../hooks/useToast'
import { blogSchema } from '../schemas/blog.schema'
import { certificationSchema } from '../schemas/certification.schema'
import { educationSchema } from '../schemas/education.schema'
import { experienceSchema } from '../schemas/experience.schema'
import { profileSchema } from '../schemas/profile.schema'
import { projectSchema } from '../schemas/project.schema'
import { skillSchema } from '../schemas/skill.schema'
import { skillGroupSchema } from '../schemas/skillGroup.schema'
import photo from '../assets/profile.png'
import { TYPES } from './config'
import { place } from './experienceData'
import { createPrefs, openBoard } from './prefsStore'
import { clashes, fromRow, same, TABLES, toPatch } from './rows'
import { createSaver } from './saver'
import { byDay, history, loadEvents, loadVisits } from './visits'

/* Everything the admin shows, loaded once from Supabase and kept as raw rows. Pages read `db`, which is
   those rows under the names in rows.js, and change them only through the actions below. */
export const StoreContext = createContext(null)
export const useStore = () => useContext(StoreContext)

/* Browser preferences. Outside React, so the Settings page, quick settings and the preview share one copy. */
export const look = createPrefs()
openBoard(look.get().prefs)

const SCHEMAS = { projects: projectSchema, experiences: experienceSchema, certifications: certificationSchema, skills: skillSchema, groups: skillGroupSchema, blog: blogSchema, profile: profileSchema, education: educationSchema }
const LISTS = Object.keys(TABLES).filter((t) => !TABLES[t].single)
/* Without these the pages would show an empty portfolio, so they wait. The rest say so on their own page. */
const NEEDED = ['projects', 'experiences', 'certifications', 'skills', 'groups', 'blog', 'messages', 'profile', 'education']
const EMPTY = { ...Object.fromEntries(LISTS.map((t) => [t, []])), profile: null, education: null, visits: [], siteEvents: [] }

const loaders = {
  ...Object.fromEntries(Object.entries(TABLES).map(([type, { table, order, descending, single }]) => [type, () => (single ? fetchSingle(table) : listTable(table, { column: order, ascending: !descending }))])),
  visits: loadVisits,
  siteEvents: loadEvents,
}

/** The rules in src/schemas, applied to just the columns being written. */
function check(type, patch) {
  const filled = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== null))
  const issue = SCHEMAS[type]?.partial().safeParse(filled).error?.issues[0]
  if (issue) throw new Error(`${String(issue.path[0] ?? '').replaceAll('_', ' ')}: ${issue.message}`.replace(/^./, (c) => c.toUpperCase()))
}

/* Set here as well as by any database trigger, so the activity list and conflict check work either way. */
const stamped = (patch, raw) => (raw && 'updated_at' in raw ? { ...patch, updated_at: new Date().toISOString() } : patch)

/** Raised when someone else changed the same fields. `fields` names them. */
class Conflict extends Error {
  constructor(fields) {
    super('This was changed in another tab or device after you opened it. Save again to replace that version.')
    this.fields = fields
  }
}

async function findRow(table, id) {
  const { data, error } = await ensureClient().from(table).select('*').eq('id', id).maybeSingle()
  if (error) throw error
  return data
}

/** Writes only what differs from `start`, after checking nobody changed those fields meanwhile. Returns the new row. */
async function writeRow(type, item, start, ctx, force) {
  const { table, single } = TABLES[type]
  const latest = await (single ? fetchSingle(table) : findRow(table, item.id))
  if (!latest && single) return insertRow(table, checked(type, item, null, null, ctx))
  if (!latest) throw new Error('It has been deleted somewhere else, so there is nothing to save to.')
  const found = force ? [] : clashes(item, start, fromRow(type, latest, ctx))
  if (found.length) throw new Conflict(found)
  const patch = checked(type, item, start, latest, ctx)
  if (!Object.keys(patch).length) return latest
  let query = ensureClient().from(table).update(stamped(patch, latest)).eq('id', latest.id)
  if (latest.updated_at) query = query.eq('updated_at', latest.updated_at)
  const { data, error } = await query.select().maybeSingle()
  if (error) throw error
  if (!data) throw new Error('Nothing was saved. It changed while saving, or your session ended. Try again.')
  return data
}
function checked(type, item, start, raw, ctx) {
  const patch = toPatch(type, item, start, raw, ctx)
  check(type, patch)
  return patch
}

function useStored(key, fallback) {
  const [value, setValue] = useState(() => {
    try { return { ...fallback, ...JSON.parse(localStorage.getItem(key)) } } catch { return fallback }
  })
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* storage is blocked: lasts until reload */ } }, [key, value])
  return [value, setValue]
}

const CONTACT = 'contact_form'
const cap = (s) => s[0].toUpperCase() + s.slice(1)
const editLink = (type, id) => (type === 'blog' ? `/admin/blog/edit/${id}` : type === 'groups' ? TYPES.groups.path : `${TYPES[type].path}?edit=${id}`)

export function useCreateStore() {
  const messages = useToast()
  const list = useToastList()
  const [raw, setRawState] = useState(EMPTY)
  const [failed, setFailed] = useState({})
  const [loaded, setLoaded] = useState({})
  const [loading, setLoading] = useState(true)
  const [log, setLog] = useState([])
  const [editor, setEditor] = useState(null)
  const { prefs } = useSyncExternalStore(look.subscribe, look.get)
  /* The contact form switch as chosen, until the database has it. */
  const [wanted, setWanted] = useState(null)
  const saver = useRef(null)
  const [flagSave, setFlagSave] = useState({ how: 'saved', error: null })
  const [noticeState, setNoticeState] = useStored('admin.notices', { read: [], pinned: [], archived: [] })

  /* The latest rows, readable by an action that runs before the next render. */
  const now = useRef(EMPTY)
  const queue = useRef(Promise.resolve())
  const setRaw = useCallback((type, change) => {
    now.current = { ...now.current, [type]: typeof change === 'function' ? change(now.current[type]) : change }
    setRawState(now.current)
  }, [])

  const toast = useCallback((text, undo) => messages.success(text, undo && { label: 'Undo', onClick: undo }), [messages])
  const complain = useCallback((e, what) => messages.error(`${what} ${e?.message ?? ''}`.trim()), [messages])

  const reload = useCallback(async (types = Object.keys(loaders)) => {
    const results = await Promise.allSettled(types.map((t) => loaders[t](now.current[t])))
    results.forEach((r, i) => { if (r.status === 'fulfilled') setRaw(types[i], r.value) })
    setFailed((f) => ({ ...f, ...Object.fromEntries(results.map((r, i) => [types[i], r.status === 'rejected' ? r.reason?.message || 'No answer' : null])) }))
    setLoaded((l) => ({ ...l, ...Object.fromEntries(types.filter((t, i) => results[i].status === 'fulfilled').map((t) => [t, true])) }))
    setLoading(false)
  }, [setRaw])
  useEffect(() => { const first = setTimeout(reload); return () => clearTimeout(first) }, [reload])

  /** Public website settings. contactForm is null until it has been read. */
  const flags = useMemo(() => ({ contactForm: wanted ?? raw.flags.find((r) => r.id === CONTACT)?.enabled ?? null }), [raw.flags, wanted])

  const db = useMemo(() => {
    const visits = byDay(raw.visits)
    return {
      ...Object.fromEntries(LISTS.map((t) => [t, raw[t].map((r) => fromRow(t, r, raw))])),
      profile: { ...fromRow('profile', raw.profile), photo },
      education: fromRow('education', raw.education),
      visits: raw.visits, siteEvents: raw.siteEvents, views: visits, events: history(raw),
    }
  }, [raw])

  const actions = useMemo(() => {
    const mapped = (type) => now.current[type].map((r) => fromRow(type, r, now.current))
    const record = (kind, text, subject, to) => setLog((l) => [{ id: crypto.randomUUID(), kind, text, subject, to, at: new Date().toISOString() }, ...l])
    const put = (type, row) => setRaw(type, (rows) => (rows.some((r) => r.id === row.id) ? rows.map((r) => (r.id === row.id ? row : r)) : [row, ...rows]))

    /* Made on first use, and kept: it holds a change that could not be written. */
    const flagSaver = () => (saver.current ??= createSaver(async (enabled) => {
      const row = await updateRow('feature_flags', CONTACT, { enabled })
      setRaw('flags', (rows) => rows.map((r) => (r.id === CONTACT ? row : r)))
    }, (how, error = null) => {
      setFlagSave({ how, error })
      if (how === 'saved') setWanted(null)
    }))

    /* Quick changes show at once and are written one after another, so two clicks cannot cross. */
    /** Changes a list. Resolves true when every changed row was written, otherwise shows what is really stored. */
    const change = (type, fn) => {
      const before = mapped(type)
      const starts = new Map(before.map((x) => [x.id, x]))
      const writes = fn(before).filter((x) => !same(x, starts.get(x.id))).map((x) => {
        const row = now.current[type].find((r) => r.id === x.id)
        return [x.id, stamped(toPatch(type, x, starts.get(x.id), row, now.current), row)]
      })
      for (const [id, patch] of writes) setRaw(type, (rows) => rows.map((r) => (r.id === id ? { ...r, ...patch } : r)))
      const run = queue.current.then(async () => {
        try {
          await Promise.all(writes.map(([id, patch]) => updateRow(TABLES[type].table, id, patch)))
          return true
        } catch (e) {
          complain(e, 'That could not be saved.')
          await reload([type])
          return false
        }
      })
      queue.current = run
      return run
    }

    return {
      reload,
      latest: async (type) => { const row = await loaders[type](); setRaw(type, row); return TABLES[type].single ? { ...fromRow(type, row, now.current), photo } : mapped(type) },
      /** Creates when the item has no id, otherwise writes what differs from `start`. Returns it as stored, or throws. */
      async save(type, item, start, force) {
        let row
        if (type === 'blog') {
          const slug = ensureUniqueSlug(slugify(item.slug || item.title), await listSlugs('blog_posts', item.id))
          item = { ...item, slug, publishedAt: item.published ? item.publishedAt ?? new Date().toISOString() : null }
        }
        if (item.id) row = await writeRow(type, item, start, now.current, force)
        else row = await insertRow(TABLES[type].table, checked(type, item, null, null, now.current))
        put(type, row)
        /* A typed place moves the others along. Two projects with one number have no certain order on the site. */
        if (type === 'projects' && (!item.id || item.order !== start?.order)) change(type, (rows) => place(rows, row.id, row.display_order))
        record(type, `${cap(TYPES[type].one)} ${item.id ? 'updated' : 'created'}`, item.title, editLink(type, row.id))
        return fromRow(type, row, now.current)
      },
      /** The profile and education pages, which are one row each. */
      async savePage(type, value, start, force) {
        const row = await writeRow(type, value, start, now.current, force)
        setRaw(type, row)
        record(type, `${cap(type)} updated`, '', `/admin/${type}`)
        return fromRow(type, row)
      },
      /** Small changes that are not worth an activity entry, such as marking a message read. */
      patch: (type, ids, next) => change(type, (rows) => rows.map((x) => (ids.includes(x.id) ? { ...x, ...next } : x))),
      reorder: change,
      async remove(type, ids, label) {
        const { table } = TABLES[type]
        const gone = now.current[type].filter((r) => ids.includes(r.id))
        /* Deleting a project unlinks its skills, so undo links them again. */
        const linked = type === 'projects' ? now.current.skills.filter((s) => ids.includes(s.related_project_id)) : []
        const results = await Promise.allSettled(gone.map((r) => deleteRow(table, r.id)))
        const done = gone.filter((r, i) => results[i].status === 'fulfilled')
        setRaw(type, (rows) => rows.filter((r) => !done.includes(r)))
        const error = results.find((r) => r.status === 'rejected')?.reason
        if (error) complain(error, done.length ? `${done.length} of ${gone.length} deleted.` : 'That could not be deleted.')
        if (linked.length) reload(['skills'])
        if (!done.length) return
        toast(`${done.length < gone.length ? `${done.length} items` : label} deleted`, async () => {
          try {
            await Promise.all(done.map((r) => insertRow(table, r)))
            await Promise.all(linked.map((s) => updateRow('skills', s.id, { related_project_id: s.related_project_id })))
            toast('Restored')
          } catch (e) {
            complain(e, 'That could not be restored.')
          }
          reload(linked.length ? [type, 'skills'] : [type])
        })
      },
      setPref: look.setPref,
      /** Rapid changes are joined; the outcome is in flagSave. */
      setFlag({ contactForm }) { setWanted(contactForm); flagSaver().push(contactForm) },
      retryFlags: () => flagSaver().retry(),
      /** The same insert the public form makes. Returns the new message's id, or throws. */
      async sendTestMessage() {
        const row = await insertRow('contact_submissions', { name: 'Test message', email: 'test@example.com', message: 'Sent from Settings to check that the contact form reaches your inbox.' })
        put('messages', row)
        return row.id
      },
      toggleNotice: (name, id, on) => setNoticeState((s) => ({ ...s, [name]: on ? [...new Set([...s[name], id])] : s[name].filter((x) => x !== id) })),
      openEditor: (type, item) => setEditor({ type, item }),
      closeEditor: () => setEditor(null),
    }
  }, [complain, reload, setNoticeState, setRaw, toast])

  /* What you did just now, then the last change to each item as the database has it. */
  const activity = useMemo(() => {
    const here = new Set(log.map((e) => e.to))
    return [...log, ...db.events.filter((e) => !here.has(e.to))].sort((a, b) => new Date(b.at) - new Date(a.at))
  }, [log, db.events])

  const blocked = NEEDED.filter((t) => !loaded[t] && failed[t])

  return { db, loading, failed, blocked, log, activity, toasts: list, dismiss: messages.dismiss, toast, complain, editor, prefs, flags, flagSave, noticeState, ...actions }
}
