import { useState } from 'react'
import { isSupabaseConfigured, loadSupabase } from '../../lib/supabaseEnv'
import { usePortfolio } from '../../context/PortfolioContext'
import { ArrowIcon } from './shared'

const IDLE = { busy: false, sent: false, error: null, fields: {} }

const CHECKS = {
  name: (v) => !v && 'Please enter your name.',
  email: (v) => (!v ? 'Please enter your email address.' : !/\S+@\S+\.\S+/.test(v) && 'Please enter a valid email address.'),
  message: (v) => !v && 'Please write a message.',
}

/* The uplink: a plain labelled form, posting the same contact_submissions
   insert the old Contact page made (src/components/Contact.jsx). */
export default function FuturisticContactForm() {
  const { flags } = usePortfolio()
  const [st, setSt] = useState(IDLE)
  const off = !isSupabaseConfigured || flags.contact_form === false

  async function onSubmit(e) {
    e.preventDefault()
    if (off || st.busy) return
    const form = e.currentTarget
    const fd = new FormData(form)
    const values = Object.fromEntries(Object.keys(CHECKS).map((k) => [k, String(fd.get(k) ?? '').trim()]))
    const fields = Object.fromEntries(Object.entries(CHECKS).map(([k, check]) => [k, check(values[k])]).filter(([, m]) => m))
    const [firstBad] = Object.keys(fields)
    if (firstBad) {
      setSt({ ...IDLE, fields })
      form.elements[firstBad].focus()
      return
    }
    setSt({ ...IDLE, busy: true })
    try {
      const supabase = await loadSupabase()
      const { error } = await supabase.from('contact_submissions').insert(values)
      setSt(error ? { ...IDLE, error: error.message || 'Could not send your message. Please try again or use email above.' } : { ...IDLE, sent: true })
    } catch {
      setSt({ ...IDLE, error: 'Could not send your message. Please try again or use email above.' })
    }
  }

  const lock = off || st.busy || st.sent
  const status = off
    ? 'The form is offline right now. Email and LinkedIn above still work.'
    : st.error ?? (st.sent ? 'Message sent. Thank you.' : '')

  /* the error sits outside the label so it describes the field without renaming it */
  const a11y = (k) => ({ name: k, required: true, disabled: lock, 'aria-invalid': !!st.fields[k], 'aria-describedby': st.fields[k] ? `${k}-error` : undefined })
  const fieldError = (k) => st.fields[k] && <p id={`${k}-error`} className="form-status err" role="alert">{st.fields[k]}</p>

  return (
    <form noValidate id="message" className="form" onSubmit={onSubmit} aria-labelledby="message-title" data-rv="up">
      <h2 id="message-title" className="k">Send a message</h2>
      <label>Name<input {...a11y('name')} autoComplete="name" maxLength={120} /></label>
      {fieldError('name')}
      <label>Email<input {...a11y('email')} type="email" autoComplete="email" maxLength={200} /></label>
      {fieldError('email')}
      <label>Message<textarea {...a11y('message')} rows={6} maxLength={5000} /></label>
      {fieldError('message')}
      <div className="fin-actions">
        <button className="cta cta--signal" type="submit" disabled={lock}>
          <i aria-hidden="true" /><span>{st.busy ? 'Sending…' : st.sent ? 'Sent' : 'Send message'}</span><ArrowIcon />
        </button>
        <p className={`form-status${st.error ? ' err' : ''}`} role="status">{status}</p>
      </div>
    </form>
  )
}
