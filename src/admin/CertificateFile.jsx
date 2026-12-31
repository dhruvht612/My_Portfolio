import { useEffect, useRef, useState } from 'react'
import { ImageOff, Upload } from 'lucide-react'
import { ACCEPT, storeCertificate } from './certFiles'
import { MAX_MB } from './profileData'

export function FileButton({ label, name, onFile, className = 'btn small' }) {
  return (
    <label className={`${className} ct-file`}>
      <Upload aria-hidden />{label}
      <input type="file" className="sr-only" accept={ACCEPT} aria-label={`${label}${name ? ` for ${name}` : ''}`} onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; if (f) onFile(f) }} />
    </label>
  )
}

/** The certificate as a picture, read only once it is near the screen. */
export function Thumb({ image, alt = '', busy, unavailable, children }) {
  const box = useRef(null)
  const [near, setNear] = useState(false)
  const [broken, setBroken] = useState(null)
  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); seen.disconnect() } }, { rootMargin: '400px' })
    seen.observe(box.current)
    return () => seen.disconnect()
  }, [])
  const gone = image && (unavailable || broken === image)
  return (
    <div ref={box} className="ct-thumb" data-empty={!image || gone || undefined} data-busy={busy || undefined}>
      {image && !gone && near ? <img src={image} alt={alt} loading="lazy" decoding="async" draggable={false} onError={() => setBroken(image)} /> : null}
      {busy ? <span role="status">Preparing the preview</span>
        : gone ? <span><ImageOff aria-hidden />Certificate file unavailable</span>
        : image ? null : <span>No certificate added</span>}
      {!busy && (!image || gone) ? children : null}
    </div>
  )
}

/** The certificate in the editing panel. The file is stored at once; the record changes on save. */
export function CertificateField({ label, value, onChange }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pick = async (file) => {
    setBusy(true)
    setError('')
    try { onChange(await storeCertificate(file)) } catch (e) { setError(e.message) }
    setBusy(false)
  }
  return (
    <div className="field wide ct-field" role="group" aria-label={label}>
      <span>{label}</span>
      <Thumb image={value} busy={busy} />
      <div className="actions">
        <FileButton label={value ? 'Replace file' : 'Add file'} onFile={pick} className="btn" />
        {value ? <button type="button" className="btn quiet" onClick={() => onChange('')}>Remove</button> : null}
        <span className="muted small-text">JPG, PNG or PDF, up to {MAX_MB} MB</span>
      </div>
      {error ? <p className="field-error" role="alert">{error}</p> : null}
    </div>
  )
}
