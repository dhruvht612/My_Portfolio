import { useEffect, useState } from 'react'
import { FileText, Upload } from 'lucide-react'
import { fetchFile, fileName, MAX_MB, sizeText, uploadPdf } from './profileData'
import { Dialog } from './ui'

/** Click, keyboard or drop. Children say what goes here. */
function DropZone({ accept, label, onFile, className = '', children }) {
  const [over, setOver] = useState(false)
  return (
    <label
      className={`dropzone ${className}`}
      data-over={over || undefined}
      onDragOver={(e) => { e.preventDefault(); setOver(true) }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) onFile(f) }}
    >
      <input type="file" className="sr-only" accept={accept} aria-label={label} onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; if (f) onFile(f) }} />
      {children}
    </label>
  )
}

export function ResumeField({ value, onChange }) {
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)

  /* Size and preview come from the stored file, so they are right after a reload too. */
  useEffect(() => {
    if (!value) return undefined
    let url
    let stale = false
    fetchFile(value).then((blob) => {
      if (stale) return
      if (blob) url = URL.createObjectURL(blob)
      setFile({ path: value, url, size: blob?.size })
    }, () => { if (!stale) setFile({ path: value }) })
    return () => { stale = true; if (url) URL.revokeObjectURL(url) }
  }, [value])

  const upload = async (picked) => {
    setError('')
    if (picked.type !== 'application/pdf') return setError('Choose a PDF file.')
    setBusy(true)
    try {
      onChange(await uploadPdf(picked))
    } catch (e) {
      setError(e.message || 'The upload did not finish. Try again.')
    }
    return setBusy(false)
  }
  const ready = file?.path === value ? file : null

  return (
    <div className="resume">
      <p className="caution"><strong>No phone number in this file.</strong> Anyone can download it, and it is published exactly as you upload it. Check the preview before you save.</p>
      {value ? (
        <div className="resume-file">
          <span className="resume-icon"><FileText aria-hidden /></span>
          <span className="txt"><strong>{fileName(value)}</strong><span>{!ready ? 'Opening' : ready.url ? `PDF, ${sizeText(ready.size)}` : 'This file is missing. Upload it again.'}</span></span>
          <button type="button" className="btn small" disabled={!ready?.url} onClick={() => setOpen(true)}>Preview</button>
          <button type="button" className="btn small quiet" onClick={() => onChange('')}>Remove</button>
        </div>
      ) : null}
      <DropZone accept="application/pdf" label={value ? 'Replace resume' : 'Upload resume'} onFile={upload} className="resume-drop">
        {!busy ? <><Upload aria-hidden /><strong>{value ? 'Drop a new PDF to replace it' : 'Drop your resume here'}</strong><span className="muted">or choose a file. PDF, up to {MAX_MB} MB</span></>
          : <><strong role="status">Uploading</strong><progress aria-label="Upload progress" /></>}
      </DropZone>
      {error ? <p className="field-error" role="alert">{error}</p> : null}
      {open && ready?.url ? (
        <Dialog label="Resume preview" className="pdf" onClose={() => setOpen(false)}>
          <header><h2>{fileName(value)}</h2><a className="btn small" href={ready.url} download={fileName(value)}>Download</a><button type="button" className="btn small" onClick={() => setOpen(false)}>Close</button></header>
          {navigator.pdfViewerEnabled === false ? <p className="muted">This browser cannot show PDFs here. Download the file to check it.</p> : <iframe src={ready.url} title="Resume" />}
        </Dialog>
      ) : null}
    </div>
  )
}
