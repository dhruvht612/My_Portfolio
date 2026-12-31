import { useState } from 'react'
import { Upload } from 'lucide-react'
import { CertificateField } from './CertificateFile'
import MarkdownBox from './MarkdownBox'
import { LEVELS } from './skillData'
import SkillMark from './SkillMark'
import { uploadToBucket } from '../lib/admin/storage'
import { useStore } from './store'

const WIDE = new Set(['', 'area', 'lines', 'tags', 'image', 'switch', 'range'])

/* Keeps the raw text while typing, so a trailing comma or blank line is not eaten mid-word. */
export function ListInput({ value, onChange, separator, rows, ...props }) {
  const [text, setText] = useState((value || []).join(separator === ',' ? ', ' : '\n'))
  const change = (e) => {
    setText(e.target.value)
    onChange(e.target.value.split(separator).map((s) => s.trim()).filter(Boolean))
  }
  return rows ? <textarea rows={rows} value={text} onChange={change} {...props} /> : <input value={text} onChange={change} {...props} />
}

/** Stores the picture at once and hands back its address. The record changes on save. */
function ImageInput({ label, value, bucket, onChange }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pick = async (file) => {
    setError(file.type.startsWith('image/') ? '' : 'Choose a picture, such as a JPG or PNG.')
    if (!file.type.startsWith('image/')) return
    setBusy(true)
    try { onChange((await uploadToBucket(bucket, file)).publicUrl) } catch (e) { setError(e.message || 'The upload did not finish. Try again.') }
    setBusy(false)
  }
  return (
    <div className="upload">
      {value ? <img src={value} alt="" /> : <span className="no-image">None</span>}
      <label className="btn">
        <Upload aria-hidden />
        {busy ? 'Uploading' : value ? 'Replace' : 'Upload'}
        <input
          type="file"
          className="sr-only"
          accept="image/*"
          disabled={busy}
          aria-label={`Upload ${label.toLowerCase()}`}
          onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; if (f) pick(f) }}
        />
      </label>
      {value ? <button type="button" className="btn quiet" onClick={() => onChange('')}>Remove</button> : null}
      {error ? <em className="field-error" role="alert">{error}</em> : null}
    </div>
  )
}

export default function Fields({ fields, value, onChange, errors = {} }) {
  const { db } = useStore()
  return (
    <div className="fields">
      {fields.map(([key, label, kind = '', opts]) => {
        const v = value[key]
        const set = (next) => onChange({ ...value, [key]: next })
        const wide = WIDE.has(kind) ? 'wide' : ''
        if (kind === 'switch') {
          return (
            <label key={key} className="switch wide">
              <span>{label}</span>
              <input type="checkbox" role="switch" checked={Boolean(v)} onChange={(e) => set(e.target.checked)} />
            </label>
          )
        }
        if (kind === 'level') {
          /* An unset or unusual level already stored stays available until another is chosen. */
          const levels = LEVELS.includes(v) ? LEVELS : [v || '', ...LEVELS]
          return (
            <div key={key} className="field wide" role="radiogroup" aria-label={label}>
              <span>{label}</span>
              <div className="sk-levels">{levels.map((l) => <label key={l}><input type="radio" name={key} className="sr-only" checked={(v || '') === l} onChange={() => set(l)} /><SkillMark level={l} />{l || 'Not set'}</label>)}</div>
            </div>
          )
        }
        if (kind === 'image') {
          return (
            <div key={key} className="field wide">
              <span>{label}</span>
              <ImageInput label={label} value={v} bucket={opts} onChange={set} />
            </div>
          )
        }
        if (kind === 'big') return <MarkdownBox key={key} label={label} value={v ?? ''} onChange={set} />
        if (kind === 'certificate') return <CertificateField key={key} label={label} value={v} onChange={set} />
        const invalid = errors[key]
        const text = { value: v ?? '', onChange: (e) => set(e.target.value), 'aria-invalid': Boolean(invalid) || undefined }
        const options = typeof opts === 'function' ? opts(db) : opts
        return (
          <label key={key} className={`field ${wide}`}>
            <span>{label}{kind === 'range' ? <output>{v ?? 50}%</output> : null}</span>
            {kind === 'area' ? <textarea rows={4} {...text} />
              : kind === 'lines' ? <ListInput rows={6} separator={'\n'} value={v} onChange={set} />
              : kind === 'tags' ? <ListInput separator="," value={v} onChange={set} placeholder="Separate with commas" />
              : kind === 'select' ? <select {...text}>{options.map((o) => <option key={o} value={o}>{o || 'None'}</option>)}</select>
              : kind === 'range' ? <input type="range" min="0" max="100" value={v ?? 50} onChange={(e) => set(Number(e.target.value))} />
              : kind === 'number' ? <input type="number" value={v ?? ''} onChange={(e) => set(e.target.value === '' ? '' : Number(e.target.value))} />
              : <input {...text} />}
            {invalid ? <em className="field-error">{invalid}</em> : null}
          </label>
        )
      })}
    </div>
  )
}
