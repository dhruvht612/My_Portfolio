import { useLayoutEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Download, ExternalLink, Maximize, Minimize, Pencil, Trash2, X, ZoomIn, ZoomOut } from 'lucide-react'
import { isPdf, linkOf, originalOf, statusOf } from './certData'
import { FileButton, Thumb } from './CertificateFile'
import { downloadUrl, originalName } from './certFiles'
import { Dialog, Segmented, Toasts } from './ui'

const MAX = 4

/** The certificate, large. Click or use the buttons to zoom, drag or scroll to move around. */
function Stage({ c, busy, onFile }) {
  const original = originalOf(c.image)
  const pdf = isPdf(original)
  const [mode, setMode] = useState('image')
  const [zoom, setZoom] = useState(1)
  const [full, setFull] = useState(false)
  const [broken, setBroken] = useState(false)
  const root = useRef(null)
  const pane = useRef(null)
  const drag = useRef(null)
  const focus = useRef(null)
  /* A picture is shown from its original, a PDF from its preview. */
  const shown = pdf ? c.image : original
  const failed = broken

  /* Keeps the point being looked at in place while the size changes. */
  const zoomTo = (next, at) => {
    const el = pane.current
    const z = Math.min(MAX, Math.max(1, next))
    if (!el || z === zoom) return
    const p = at ?? { x: el.clientWidth / 2, y: el.clientHeight / 2 }
    focus.current = { p, x: (el.scrollLeft + p.x) / zoom, y: (el.scrollTop + p.y) / zoom }
    setZoom(z)
  }
  useLayoutEffect(() => {
    const f = focus.current
    if (f) pane.current?.scrollTo(f.x * zoom - f.p.x, f.y * zoom - f.p.y)
  }, [zoom])
  useLayoutEffect(() => {
    const el = root.current
    const sync = () => setFull(document.fullscreenElement === el)
    el.addEventListener('fullscreenchange', sync)
    return () => el.removeEventListener('fullscreenchange', sync)
  }, [])

  const onKeyDown = (e) => {
    const next = { '+': zoom + 0.5, '=': zoom + 0.5, '-': zoom - 0.5, 0: 1 }[e.key]
    if (next !== undefined && !e.ctrlKey && !e.metaKey && mode === 'image') { e.preventDefault(); zoomTo(next) }
    /* While zoomed the arrow keys move around the certificate instead of changing it. */
    if (zoom > 1 && e.key.startsWith('Arrow') && e.target === pane.current) e.stopPropagation()
  }
  const down = (e) => {
    if (e.pointerType !== 'mouse' || e.button) return
    e.preventDefault()
    pane.current.focus({ preventScroll: true })
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { x: e.clientX, y: e.clientY, left: pane.current.scrollLeft, top: pane.current.scrollTop, moved: false }
  }
  const move = (e) => {
    const d = drag.current
    if (!d) return
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 4) d.moved = true
    if (d.moved) pane.current.scrollTo(d.left - (e.clientX - d.x), d.top - (e.clientY - d.y))
  }
  const up = (e) => {
    const d = drag.current
    drag.current = null
    if (!d || d.moved) return
    const box = pane.current.getBoundingClientRect()
    zoomTo(zoom > 1 ? 1 : 2, { x: e.clientX - box.left, y: e.clientY - box.top })
  }

  if (!c.image || failed || busy) {
    return (
      <div ref={root} className="ct-stage">
        <Thumb image={c.image} unavailable={failed} busy={busy}><FileButton label={c.image ? 'Add it again' : 'Add certificate'} name={c.title} onFile={onFile} className="btn" /></Thumb>
      </div>
    )
  }
  return (
    <div ref={root} className="ct-stage" onKeyDown={onKeyDown}>
      {mode === 'pdf' ? (
        navigator.pdfViewerEnabled === false ? <p className="ct-note">This browser cannot show PDFs here. Download the original to read it.</p>
          : <iframe src={original} title={`${c.title}, PDF`} />
      ) : (
        <div ref={pane} className="ct-pane" data-autofocus data-zoomed={zoom > 1 || undefined} tabIndex={0} role="group" aria-label="Certificate. Plus and minus zoom, arrow keys move around when zoomed." onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { drag.current = null }}>
          <div style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%` }}><img src={shown} alt={`${c.title} certificate from ${c.issuer}`} draggable={false} onError={() => setBroken(true)} /></div>
        </div>
      )}
      <div className="ct-bar">
        {pdf ? <Segmented label="Show" value={mode} onChange={(m) => { focus.current = null; setZoom(1); setMode(m) }} options={[['image', 'Picture'], ['pdf', 'PDF']]} /> : null}
        {mode === 'image' ? (
          <div className="ct-zoom" role="group" aria-label="Zoom">
            <button type="button" className="icon-btn" aria-label="Zoom out" aria-disabled={zoom <= 1} onClick={() => zoomTo(zoom - 0.5)}><ZoomOut /></button>
            <output aria-live="polite">{Math.round(zoom * 100)}%</output>
            <button type="button" className="icon-btn" aria-label="Zoom in" aria-disabled={zoom >= MAX} onClick={() => zoomTo(zoom + 0.5)}><ZoomIn /></button>
          </div>
        ) : null}
        {document.fullscreenEnabled ? (
          <button type="button" className="icon-btn" aria-label={full ? 'Exit fullscreen' : 'Fullscreen'} onClick={() => (full ? document.exitFullscreen() : root.current.requestFullscreen()).catch(() => {})}>{full ? <Minimize /> : <Maximize />}</button>
        ) : null}
      </div>
    </div>
  )
}

export default function CertificateViewer({ c, at, total, busy, onStep, onFile, onClear, onEdit, onDelete, onClose }) {
  const link = linkOf(c.url)
  /* Two records store their web address as the ID as well; it is shown once, as the link. */
  const id = linkOf(c.credentialId) ? '' : c.credentialId
  const facts = [['Issued by', c.issuer], [c.issued ? 'Completed' : 'Status', c.issued || statusOf(c)], ['Category', c.category], ['Credential ID', id && <code>{id}</code>], ['Applied in', c.project]].filter(([, v]) => v)
  const onKeyDown = (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
    if (!step || total < 2 || e.altKey || e.ctrlKey || e.metaKey || e.target.matches('input')) return
    e.preventDefault()
    onStep(step)
  }
  return (
    <Dialog label={c.title} className="ct-view" onClose={onClose}>
      <div className="ct-layout" onKeyDown={onKeyDown}>
        <Stage key={`${c.id}${c.image}`} c={c} busy={busy} onFile={onFile} />
        <div className="ct-info">
          <header>
            {total > 1 ? (
              <>
                <button type="button" className="icon-btn" aria-label="Previous certificate" onClick={() => onStep(-1)}><ChevronLeft /></button>
                <button type="button" className="icon-btn" aria-label="Next certificate" onClick={() => onStep(1)}><ChevronRight /></button>
                <span>{at + 1} of {total}</span>
              </>
            ) : null}
            <button type="button" className="icon-btn push" aria-label="Close" onClick={onClose}><X /></button>
          </header>
          <div className="ct-text" tabIndex={0} role="group" aria-label="About this certificate">
            <h2 aria-live="polite">{c.title}</h2>
            <dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
            {c.tags?.length ? <><h3>Skills acquired</h3><ul className="ct-tags">{c.tags.map((t) => <li key={t}>{t}</li>)}</ul></> : null}
            {c.learned || c.applied ? <><h3>Description</h3>{c.learned ? <p>{c.learned}</p> : null}{c.applied ? <p>{c.applied}</p> : null}</> : null}
          </div>
          <footer>
            {link ? <a className="btn primary" href={link} target="_blank" rel="noreferrer"><ExternalLink aria-hidden />Verify<span className="sr-only"> (opens a new tab)</span></a> : null}
            {c.image ? <a className="btn" href={downloadUrl(c.image)} download={originalName(c.image)} target="_blank" rel="noreferrer"><Download aria-hidden />Download original</a> : null}
            {c.image && !busy ? <FileButton label="Replace file" name={c.title} onFile={onFile} className="btn" /> : null}
            {c.image && !busy ? <button type="button" className="btn quiet" onClick={onClear}>Remove file</button> : null}
            <button type="button" className="btn" onClick={onEdit}><Pencil aria-hidden />Edit</button>
            <button type="button" className="btn quiet" onClick={onDelete}><Trash2 aria-hidden />Delete</button>
          </footer>
        </div>
      </div>
      {/* The page's own messages are behind this window and cannot be clicked. */}
      <Toasts />
    </Dialog>
  )
}
