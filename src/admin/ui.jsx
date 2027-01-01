import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { formatDistanceToNow } from 'date-fns'
import { X } from 'lucide-react'
import { useStore } from './store'

export function Ago({ at }) {
  return <time dateTime={at} title={new Date(at).toLocaleString()}>{formatDistanceToNow(new Date(at), { addSuffix: true })}</time>
}

export function PageHead({ title, sub, children }) {
  return (
    <header className="page-head">
      <div>
        <h1 tabIndex={-1}>{title}</h1>
        {sub ? <p>{sub}</p> : null}
      </div>
      {children ? <div className="actions">{children}</div> : null}
    </header>
  )
}

export function Panel({ title, sub, action, className = '', children }) {
  const id = useId()
  return (
    <section className={`panel ${className}`} aria-labelledby={title ? id : undefined}>
      {title ? (
        <header className="panel-head">
          <div><h2 id={id}>{title}</h2>{sub ? <p>{sub}</p> : null}</div>
          {action}
        </header>
      ) : null}
      {children}
    </section>
  )
}

export function Empty({ title, children }) {
  return <div className="empty"><strong>{title}</strong>{children ? <p>{children}</p> : null}</div>
}

export function Meter({ value, label }) {
  return <span className="meter" role="img" aria-label={label ?? `${value}%`}><i style={{ width: `${value}%` }} /></span>
}

export function Segmented({ label, options, value, onChange }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>
      ))}
    </div>
  )
}

/** Native dialog: the browser supplies the focus trap, Escape and focus return. */
export function Dialog({ label, className = '', onClose, children }) {
  const ref = useRef(null)
  /* A layout effect closes it while it is still in the page, which is when the browser can return focus. */
  useLayoutEffect(() => {
    const el = ref.current
    el.showModal()
    el.querySelector('[data-autofocus], input, textarea')?.focus()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={className}
      aria-label={label}
      onCancel={(e) => { e.preventDefault(); onClose() }}
      /* Browsers force a dialog shut on a second Escape; keep React in step when they do. */
      onClose={() => { if (!ref.current?.open) onClose() }}
      onMouseDown={(e) => { if (e.target === ref.current) onClose() }}
    >
      {children}
    </dialog>
  )
}

export function Confirm({ title, body, action, onConfirm, onClose }) {
  return (
    <Dialog label={title} className="confirm" onClose={onClose}>
      <h2>{title}</h2>
      <p>{body}</p>
      <div className="actions">
        <button type="button" className="btn" onClick={onClose}>Cancel</button>
        <button type="button" className={`btn primary ${action === 'Delete' ? 'danger' : ''}`} onClick={() => { onConfirm(); onClose() }}>{action}</button>
      </div>
    </Dialog>
  )
}

/** Dropdown. Children are buttons or links; arrow keys move between them. `stay` keeps it open after a choice that is not a link. */
export function Menu({ label, trigger, className = '', panelClass = '', rootClass = '', stay, children }) {
  const [open, setOpen] = useState(false)
  const root = useRef(null)
  const button = useRef(null)
  const items = () => [...root.current.querySelectorAll('.menu-panel a, .menu-panel button')]

  useEffect(() => {
    if (!open) return undefined
    items()[0]?.focus({ preventScroll: true })
    const outside = (e) => { if (!root.current.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  const onKeyDown = (e) => {
    if (!open) return
    if (e.key === 'Escape') { setOpen(false); button.current.focus() }
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    const list = items()
    list[(list.indexOf(document.activeElement) + step + list.length) % list.length]?.focus()
  }

  return (
    <div className={`menu ${rootClass}`} ref={root} onKeyDown={onKeyDown} onBlur={(e) => { if (e.relatedTarget && !root.current.contains(e.relatedTarget)) setOpen(false) }}>
      <button ref={button} type="button" className={className} aria-label={label} aria-expanded={open} onClick={() => setOpen((o) => !o)}>{trigger}</button>
      <AnimatePresence>
        {open ? (
          <motion.div
            className={`menu-panel ${panelClass}`}
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.08 } }}
            transition={{ duration: 0.14, ease: 'easeOut' }}
            onClick={(e) => { if (e.target.closest(stay ? 'a, [data-close]' : 'a, button')) setOpen(false) }}
          >
            {children}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}

export function Toasts() {
  const { toasts, dismiss } = useStore()
  return (
    <div className="toasts" role="status" aria-live="polite">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div key={t.id} layout className="toast" data-type={t.type} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 20 }} transition={{ duration: 0.18 }}>
            <span>{t.message}</span>
            {t.action ? <button type="button" className="btn small" onClick={() => { t.action.onClick(); dismiss(t.id) }}>{t.action.label}</button> : null}
            <button type="button" className="icon-btn" aria-label="Dismiss" onClick={() => dismiss(t.id)}><X /></button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
