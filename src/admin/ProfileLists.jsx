import { useRef, useState } from 'react'
import { GripVertical, Pencil, Plus, X } from 'lucide-react'
import { moved } from './profileData'
import { FaIcon, ICONS } from './profileIcons'
import { useStore } from './store'
import { Menu } from './ui'

/** Reorder by dragging a handle with mouse or touch, or with the arrow keys while it is focused. */
function useReorder(count, onMove) {
  const root = useRef(null)
  const [drag, setDrag] = useState(null)
  const indexAt = (e) => {
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-i]')
    return el && root.current.contains(el) ? Number(el.dataset.i) : null
  }
  const item = (i) => ({ 'data-i': i, 'data-dragging': drag?.from === i || undefined, 'data-target': (drag && drag.over === i && drag.from !== i) || undefined })
  const grip = (i, name) => (
    <button
      type="button"
      className="icon-btn grip"
      aria-label={`Move ${name || 'item'}, position ${i + 1} of ${count}. Use the arrow keys.`}
      onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); setDrag({ from: i, over: i }) }}
      onPointerMove={(e) => { if (!drag) return; const over = indexAt(e); if (over !== null && over !== drag.over) setDrag({ ...drag, over }) }}
      onPointerUp={() => { if (drag && drag.over !== drag.from) onMove(drag.from, drag.over); setDrag(null) }}
      onPointerCancel={() => setDrag(null)}
      onKeyDown={(e) => {
        const to = i + ({ ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key] ?? 0)
        if (to === i) return
        e.preventDefault()
        if (to < 0 || to >= count) return
        onMove(i, to)
        requestAnimationFrame(() => root.current?.querySelector(`[data-i="${to}"] .grip`)?.focus())
      }}
    ><GripVertical /></button>
  )
  return { root, item, grip }
}

/** Short lines of text: roles and badge addresses. `render` draws something in front of each. */
export function LineList({ value, onChange, label, add, placeholder, invalid, lead }) {
  const { root, item, grip } = useReorder(value.length, (from, to) => onChange(moved(value, from, to)))
  const focusRow = (i) => requestAnimationFrame(() => root.current?.querySelector(`[data-i="${i}"] input`)?.focus())
  const insert = (i) => { onChange([...value.slice(0, i), '', ...value.slice(i)]); focusRow(i) }
  return (
    <div className="line-list">
      <ul ref={root}>
        {value.map((text, i) => (
          <li key={i} {...item(i)}>
            {grip(i, text)}
            {lead?.(text)}
            <input
              value={text}
              placeholder={placeholder}
              aria-label={`${label} ${i + 1}`}
              aria-invalid={invalid?.(text) || undefined}
              onChange={(e) => onChange(value.map((t, j) => (j === i ? e.target.value : t)))}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); insert(i + 1) } }}
            />
            <button type="button" className="icon-btn" aria-label={`Remove ${text || `${label.toLowerCase()} ${i + 1}`}`} onClick={() => { onChange(value.filter((_, j) => j !== i)); focusRow(Math.max(0, i - 1)) }}><X /></button>
          </li>
        ))}
      </ul>
      <button type="button" className="btn small" onClick={() => insert(value.length)}><Plus aria-hidden />{add}</button>
    </div>
  )
}

function IconPicker({ value, onChange }) {
  return (
    <Menu label={`Icon: ${ICONS[value]?.[1] ?? 'none'}. Change`} className="card-icon" panelClass="icon-panel" trigger={<FaIcon name={value} />}>
      {Object.entries(ICONS).map(([name, [, label]]) => <button key={name} type="button" aria-label={label} title={label} aria-pressed={name === value} onClick={() => onChange(name)}><FaIcon name={name} /></button>)}
    </Menu>
  )
}

/** Interests and fun facts. `mark` is the field that holds the picture: `icon` or `emoji`. */
export function CardGrid({ value, onChange, mark, one, showErrors }) {
  const { toast } = useStore()
  const [editing, setEditing] = useState(null)
  const { root, item, grip } = useReorder(value.length, (from, to) => { setEditing(null); onChange((list) => moved(list, from, to)) })
  const set = (i, change) => onChange((list) => list.map((c, j) => (j === i ? { ...c, ...change } : c)))
  const focusIn = (i, what) => requestAnimationFrame(() => root.current?.querySelector(`[data-i="${i}"] ${what}`)?.focus())
  const edit = (i) => { setEditing(i); focusIn(i, 'input[name="title"]') }
  const drop = (i) => {
    const card = value[i]
    setEditing(null)
    onChange((list) => list.filter((_, j) => j !== i))
    if (card.title || card.copy) toast(`${card.title || 'Card'} removed`, () => onChange((list) => [...list.slice(0, i), card, ...list.slice(i)]))
    requestAnimationFrame(() => (root.current?.querySelector(`[data-i="${Math.min(i, value.length - 2)}"] .grip`) ?? root.current?.querySelector('.add-card'))?.focus())
  }
  const finish = (i) => { if (!value[i].title.trim() && !value[i].copy.trim()) drop(i); else { setEditing(null); focusIn(i, '.edit') } }

  return (
    <ul className="card-grid" ref={root}>
      {value.map((card, i) => {
        const untitled = showErrors && !card.title.trim() && card.copy.trim()
        const open = editing === i || untitled
        return (
          <li key={i} className="p-card" {...item(i)} data-editing={open || undefined} onKeyDown={(e) => { if (open && e.key === 'Escape' && !e.target.closest('.menu')) { e.stopPropagation(); finish(i) } }}>
            <div className="card-top">
              {open
                ? mark === 'icon' ? <IconPicker value={card.icon} onChange={(icon) => set(i, { icon })} /> : <input className="card-icon" value={card.emoji} maxLength={8} aria-label="Emoji" onChange={(e) => set(i, { emoji: e.target.value })} />
                : <span className="card-icon">{mark === 'icon' ? <FaIcon name={card.icon} /> : <i aria-hidden>{card.emoji}</i>}</span>}
              <span className="card-tools">
                {open ? null : <button type="button" className="icon-btn edit" aria-label={`Edit ${card.title}`} onClick={() => edit(i)}><Pencil /></button>}
                <button type="button" className="icon-btn" aria-label={`Remove ${card.title || one}`} onClick={() => drop(i)}><X /></button>
                {grip(i, card.title)}
              </span>
            </div>
            {open ? (
              <>
                <label className="field"><span>Title</span><input name="title" value={card.title} aria-invalid={untitled || undefined} onChange={(e) => set(i, { title: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); finish(i) } }} /></label>
                <label className="field"><span>Description</span><textarea rows={4} value={card.copy} onChange={(e) => set(i, { copy: e.target.value })} /></label>
                <button type="button" className="btn small" onClick={() => finish(i)}>Done</button>
              </>
            ) : <><h3>{card.title}</h3><p>{card.copy}</p></>}
          </li>
        )
      })}
      <li><button type="button" className="add-card" onClick={() => { onChange((list) => [...list, { [mark]: mark === 'icon' ? 'fas fa-code' : '✨', title: '', copy: '' }]); edit(value.length) }}><Plus aria-hidden />Add {one}</button></li>
    </ul>
  )
}
