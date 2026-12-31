import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { X } from 'lucide-react'
import { TYPES } from './config'
import ExperienceEditor from './ExperienceEditor'
import Fields from './Fields'
import Folder, { FolderShapes } from './Folder'
import { gapText, missing } from './insights'
import { problems } from './projectData'
import { levelText, nextOrder, problems as skillProblems } from './skillData'
import SkillMark from './SkillMark'
import { useStore } from './store'
import { Dialog } from './ui'

/** Side panel for creating and editing any content type. */
export default function Editor() {
  const { editor, closeEditor } = useStore()
  if (!editor) return null
  if (editor.type === 'experiences') return <ExperienceEditor key={editor.item?.id ?? 'new'} item={editor.item} onClose={closeEditor} />
  return <EditorPanel key={`${editor.type}-${editor.item?.id ?? 'new'}`} {...editor} onClose={closeEditor} />
}

function EditorPanel({ type, item, onClose }) {
  const { db, save, remove, toast } = useStore()
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState(null)
  const meta = TYPES[type]
  const [start] = useState(() => ({ title: '', ...(type === 'skills' ? { group: db.groups[0]?.title, percent: 50, level: '', details: '' } : {}), ...(type === 'projects' ? { tech: [], categories: [], features: [] } : {}), ...item }))
  const [draft, setDraft] = useState(start)
  const [tried, setTried] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const form = useRef(null)
  const isNew = !item?.id
  const inUse = type === 'groups' && db.skills.some((s) => s.group === item?.title)

  const errors = type === 'projects' ? problems(draft) : skillProblems(type, draft, db)

  const [moreOpen, setMoreOpen] = useState(!isNew && missing(type, start).length > 0)
  const change = (v) => { setDraft(v); setLeaving(false) }

  const tryClose = () => (draft !== start && !leaving ? setLeaving(true) : onClose())
  const submit = async (e) => {
    e.preventDefault()
    if (busy) return
    if (Object.keys(errors).length) {
      flushSync(() => setTried(true))
      form.current.querySelector('[aria-invalid]')?.focus()
      return
    }
    /* A new skill, or one moved to another group, goes to the end of that group unless a place was typed. */
    const place = type === 'skills' && (isNew || draft.group !== start.group) && draft.order === start.order ? { order: nextOrder(db.skills, draft.group) } : type === 'groups' && isNew && !draft.order ? { order: nextOrder(db.groups) } : null
    setBusy(true)
    try {
      await save(type, { ...draft, title: draft.title.trim(), ...place }, start, Boolean(failure?.fields))
    } catch (err) {
      setFailure(err)
      setBusy(false)
      return
    }
    toast(isNew ? `${meta.one[0].toUpperCase()}${meta.one.slice(1)} created` : 'Changes saved')
    onClose()
  }

  return (
    <Dialog label={`${isNew ? 'New' : 'Edit'} ${meta.one}`} className="drawer" onClose={tryClose}>
      <form ref={form} onSubmit={submit} noValidate>
        <header>
          <div>
            <h2>{isNew ? 'New' : 'Edit'} {meta.one}</h2>
            {isNew || type === 'groups' ? null : <p className="muted">{gapText(type, draft)}</p>}
          </div>
          <button type="button" className="icon-btn" aria-label="Close" onClick={tryClose}><X /></button>
        </header>
        <div className="drawer-body">
          {type === 'projects' ? <div className="pj-preview" aria-hidden><FolderShapes /><Folder p={draft} /></div> : null}
          {type === 'skills' ? <div className="sk-preview" aria-hidden><SkillMark level={draft.level} /><div><strong>{draft.title || 'New skill'}</strong><span>{levelText(draft.level)}, {draft.group}</span></div></div> : null}
          <Fields fields={meta.fields} value={draft} onChange={change} errors={tried ? errors : {}} />
          {meta.more ? <details open={moreOpen} onToggle={(e) => setMoreOpen(e.currentTarget.open)}><summary>Details and other settings</summary><Fields fields={meta.more} value={draft} onChange={change} /></details> : null}
        </div>
        {failure ? <p className="field-error drawer-error" role="alert">{failure.message}</p> : null}
        {leaving ? (
          <footer key="leaving" role="alert">
            <span>Discard your changes?</span>
            <button type="button" className="btn push" onClick={onClose}>Discard</button>
            <button type="button" className="btn primary" onClick={() => setLeaving(false)}>Keep editing</button>
          </footer>
        ) : (
          <footer key="actions">
            {isNew ? null : inUse ? <span className="muted small-text">Move its skills before deleting</span> : (
              <button type="button" className="btn quiet" onClick={() => { remove(type, [item.id], item.title); onClose() }}>Delete</button>
            )}
            <button type="button" className="btn push" onClick={tryClose}>Cancel</button>
            <button className="btn primary" disabled={busy}>{busy ? 'Saving' : isNew ? 'Create' : 'Save changes'}</button>
          </footer>
        )}
      </form>
    </Dialog>
  )
}
