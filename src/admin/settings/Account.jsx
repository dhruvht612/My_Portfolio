import { useEffect, useId, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Check, Copy, Eye, EyeOff, KeyRound, LogIn, Mail, ShieldCheck, Smartphone, UserRound } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useStore } from '../store'
import { Ago, Confirm } from '../ui'
import { activityOf, changedDetails, checkDetails, checkPassword, deviceOf, fromEmailLink, labelOf, nameOf, nextName, startedAt, strengthOf } from './accountRules'
import { Row, Section } from './controls'
import Frame from './Frame'
import { useAccount, useTask } from './useAccount'
import './account.css'

const when = (iso) => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
const day = (iso) => new Date(iso).toLocaleDateString(undefined, { dateStyle: 'medium' })

/** Opens a form and, when it closes, puts the keyboard back on the button that opened it. */
function useOpen(from = false) {
  const [open, setOpen] = useState(from)
  const button = useRef(null)
  const was = useRef(false)
  useEffect(() => {
    if (was.current && !open) button.current?.focus({ preventScroll: true })
    was.current = open
  }, [open])
  return [open, setOpen, button]
}

function Field({ label, error, hint, children, ...input }) {
  const id = useId()
  const about = [error && `${id}-e`, hint && `${id}-h`].filter(Boolean).join(' ') || undefined
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <span className="ac-input"><input id={id} aria-invalid={error ? true : undefined} aria-describedby={about} {...input} />{children}</span>
      {error ? <em className="field-error" id={`${id}-e`}>{error}</em> : null}
      {hint ? <span className="ac-hint" id={`${id}-h`}>{hint}</span> : null}
    </div>
  )
}
const Problem = ({ children }) => (children ? <p role="alert" className="ac-problem">{children}</p> : null)
const State = ({ on, children }) => <span className="ac-state" data-on={on ? '' : undefined}>{on ? <Check aria-hidden /> : <i aria-hidden />}{children}</span>

/** Who you are, and each step someone must pass to sign in as you. */
function Overview({ user, factors }) {
  const { db } = useStore()
  const on = factors.length > 0
  const steps = [
    [Mail, 'Email', user.email, true],
    [KeyRound, 'Password', 'Asked every time', true],
    [Smartphone, 'Authenticator code', on ? `From ${factors.length === 1 ? 'your phone' : `any of ${factors.length} apps`}` : 'Not asked yet', on],
    [LogIn, 'Admin', 'This console', true],
  ]
  return (
    <section className="panel ac-top" aria-label="Your account">
      <div className="ac-who">
        {db.profile.photo ? <img src={db.profile.photo} alt="" /> : <span className="none"><UserRound aria-hidden /></span>}
        <div><strong>{nameOf(user) || 'No name yet'}</strong><p>{user.email}</p></div>
      </div>
      <ol className="ac-path" aria-label="Steps to sign in">
        {steps.map(([Icon, title, note, set]) => <li key={title} data-off={set ? undefined : ''}><span className="ac-dot"><Icon aria-hidden /></span><strong>{title}</strong><small>{note}</small></li>)}
      </ol>
      {on ? null : <p className="ac-advice">Right now a stolen password is enough to get in. <Link className="link" to="#two-factor">Add an authenticator code</Link></p>}
    </section>
  )
}

function Details({ account: { user, ask, load } }) {
  const { toast } = useStore()
  const [open, setOpen, button] = useOpen()
  const [value, setValue] = useState(null)
  const [shown, setShown] = useState({})
  const save = useTask()
  const again = useTask()
  const change = open ? changedDetails(user, value) : null
  const edit = () => { setValue({ name: nameOf(user), email: user.email }); setShown({}); save.clear(); setOpen(true) }
  const set = (k) => (e) => { setValue({ ...value, [k]: e.target.value }); setShown({ ...shown, [k]: undefined }) }

  const submit = (e) => {
    e.preventDefault()
    const wrong = checkDetails(value)
    setShown(wrong)
    if (Object.keys(wrong).length) { e.currentTarget.elements[wrong.name ? 0 : 1].focus(); return }
    if (!change) return
    save.run(async () => {
      await ask((auth) => auth.updateUser(change))
      await load()
      setOpen(false)
      toast(change.email ? 'Saved. Confirm the new email from your inbox' : 'Name saved')
    })
  }
  const resend = () => again.run(async () => { await ask((auth) => auth.resend({ type: 'email_change', email: user.email })); toast('Confirmation sent again') })

  return (
    <Section id="details" sub="Your name and email for signing in. What visitors read about you is on the Profile page.">
      {open ? (
        <form className="ac-form" onSubmit={submit} noValidate>
          <div className="fields">
            <Field label="Full name" value={value.name} onChange={set('name')} error={shown.name} autoComplete="name" autoFocus />
            <Field label="Email" type="email" value={value.email} onChange={set('email')} error={shown.email} autoComplete="email" hint={change?.email ? 'The change waits until you open the link we email you. Until then, sign in with the address you have now.' : undefined} />
          </div>
          <Problem>{save.error}</Problem>
          <div className="actions">
            <button className="btn primary" disabled={save.busy || !change}>{save.busy ? 'Saving' : 'Save changes'}</button>
            <button type="button" className="btn" disabled={save.busy} onClick={() => setOpen(false)}>Cancel</button>
            <span className="muted" role="status">{save.busy ? '' : change ? 'Not saved yet' : 'No changes'}</span>
          </div>
        </form>
      ) : (
        <div className="ac-facts">
          <dl>
            <div><dt>Full name</dt><dd>{nameOf(user) || 'Not set'}</dd></div>
            <div><dt>Email</dt><dd>{user.email}<State on={user.email_confirmed_at}>{user.email_confirmed_at ? 'Confirmed' : 'Not confirmed'}</State></dd></div>
          </dl>
          <button type="button" className="btn" ref={button} onClick={edit}>Edit<span className="sr-only"> name and email</span></button>
        </div>
      )}
      {user.new_email ? (
        <div className="ac-note"><Mail aria-hidden /><p><strong>Waiting for you to confirm {user.new_email}</strong>Open the link in that inbox. Your current inbox may get one to open too.</p><button type="button" className="btn small" disabled={again.busy} onClick={resend}>{again.busy ? 'Sending' : 'Send again'}</button></div>
      ) : null}
      <Problem>{again.error}</Problem>
    </Section>
  )
}

/** Scan, then prove it works. Two-factor is on only after the sign-in service accepts a code. */
function Setup({ setup, ask, load, onDone, onCancel }) {
  const { toast } = useStore()
  const [code, setCode] = useState('')
  const [copied, setCopied] = useState(false)
  const task = useTask()
  const box = useRef(null)
  const verify = (e) => {
    e.preventDefault()
    task.run(async () => {
      try { await ask((auth) => auth.mfa.challengeAndVerify({ factorId: setup.id, code })) } catch (error) { setCode(''); box.current?.querySelector('input').focus(); throw error }
      await load()
      toast(setup.first ? 'Two-factor login is on' : 'Backup authenticator added')
      onDone()
    })
  }
  const copy = async () => { try { await navigator.clipboard.writeText(setup.secret); setCopied(true) } catch { toast('This browser did not allow copying. Select the key instead') } }
  return (
    <form className="ac-setup" onSubmit={verify}>
      <img src={setup.qr} alt="QR code to scan with your authenticator app" />
      <ol>
        <li><strong>Scan the code</strong><p>Use an authenticator app, such as Google Authenticator, 1Password or Authy{setup.first ? '' : ', on a different device from the first one'}.</p>
          <div className="ac-key"><code aria-label="Setup key">{setup.secret.match(/.{1,4}/g).join(' ')}</code><button type="button" className="btn small" onClick={copy}>{copied ? <Check aria-hidden /> : <Copy aria-hidden />}{copied ? 'Copied' : 'Copy key'}</button></div>
          <p>No camera? Type this key into the app. Do not share it or save it in a note.</p></li>
        <li ref={box}><strong>Enter the 6 digits it shows</strong>
          <Field label="6-digit code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" autoFocus />
        </li>
      </ol>
      <Problem>{task.error}</Problem>
      <div className="actions">
        <button className="btn primary" disabled={task.busy || code.length !== 6}>{task.busy ? 'Checking' : setup.first ? 'Turn on' : 'Add authenticator'}</button>
        <button type="button" className="btn" disabled={task.busy} onClick={onCancel}>Cancel</button>
        <span className="muted">Finishing logs out your other browsers.</span>
      </div>
    </form>
  )
}

function TwoFactor({ account: { factors, ask, load }, setup, start, stop, starting }) {
  const { toast } = useStore()
  const [asking, setAsking] = useState(null)
  const off = useTask()
  const on = factors.length > 0
  const remove = (f) => off.run(async () => {
    await ask((auth) => auth.mfa.unenroll({ factorId: f.id }))
    /* Without this the old level stays in the session until it next renews. */
    await ask((auth) => auth.refreshSession()).catch(() => {})
    await load()
    toast(factors.length === 1 ? 'Two-factor login is off' : `${labelOf(f)} removed`)
  })
  return (
    <Section id="two-factor" sub="After your password, sign-in also asks for a code from an app on your phone. Someone who learns your password still cannot get in.">
      <div className="st-row">
        <div><strong>{on ? 'Enabled' : 'Not enabled'}<State on={on}>{on ? 'Asked at every sign-in' : 'Password only'}</State></strong>
          <p>{on ? 'Signing in needs your password and a code from one of these.' : 'You need an authenticator app. It takes one scan and one code.'}</p></div>
        {on || setup ? null : <button type="button" className="btn primary" disabled={starting.busy} onClick={start}>{starting.busy ? 'Preparing' : 'Set up'}</button>}
      </div>
      {on ? (
        <ul className="ac-list" aria-label="Your authenticators">
          {factors.map((f) => <li key={f.id}><Smartphone aria-hidden /><div><strong>{labelOf(f)}</strong><p>Added {day(f.created_at)}</p></div><button type="button" className="btn" disabled={off.busy} onClick={() => setAsking(f)}>{factors.length === 1 ? 'Turn off' : 'Remove'}<span className="sr-only">: {labelOf(f)}</span></button></li>)}
        </ul>
      ) : null}
      {setup ? <Setup key={setup.id} setup={setup} ask={ask} load={load} onDone={() => stop(true)} onCancel={() => stop(false)} /> : null}
      <Problem>{starting.error || off.error}</Problem>
      {asking ? <Confirm title={factors.length === 1 ? 'Turn off two-factor login?' : `Remove ${labelOf(asking)}?`} action={factors.length === 1 ? 'Turn off' : 'Remove'}
        body={factors.length === 1 ? 'Your password alone will be enough to sign in. The codes in your authenticator app stop working; to turn this on again you scan a new code.' : 'Codes from this authenticator stop working at once. Your other authenticator still signs you in.'}
        onConfirm={() => remove(asking)} onClose={() => setAsking(null)} /> : null}
    </Section>
  )
}

const EMPTY = { current: '', next: '', again: '', nonce: '' }
function Password({ account: { user, claims, ask } }) {
  /* From a reset link the old password is not known, and the sign-in service does not ask for it. */
  const reset = fromEmailLink(claims)
  const [open, setOpen, button] = useOpen(reset)
  const [value, setValue] = useState(EMPTY)
  const [wrong, setWrong] = useState({})
  const [show, setShow] = useState(false)
  const [others, setOthers] = useState(true)
  const [emailed, setEmailed] = useState(false)
  const [done, setDone] = useState('')
  const task = useTask()
  const strength = strengthOf(value.next, [nameOf(user), user.email])
  const close = (said = '') => { setValue(EMPTY); setWrong({}); setShow(false); setEmailed(false); task.clear(); setDone(said); setOpen(false) }
  const box = (key, label, autoComplete, extra) => (
    <Field label={label} type={show ? 'text' : 'password'} value={value[key]} error={wrong[key]} autoComplete={autoComplete} {...extra}
      onChange={(e) => { setValue({ ...value, [key]: e.target.value }); setWrong({ ...wrong, [key]: undefined }) }} />
  )
  const submit = (e) => {
    e.preventDefault()
    const found = checkPassword(value, !reset)
    setWrong(found)
    const first = Object.keys(found)[0]
    if (first) { e.currentTarget.querySelector(`[name="${first}"]`)?.focus(); return }
    task.run(async () => {
      try {
        await ask((auth) => auth.updateUser({ password: value.next, ...(!reset && { current_password: value.current }), ...(emailed && { nonce: value.nonce.trim() }) }))
      } catch (error) {
        if (error.code !== 'reauthentication_needed') throw error
        await ask((auth) => auth.reauthenticate())
        setEmailed(true)
        return
      }
      let said = 'Password changed.'
      if (others) said = await ask((auth) => auth.signOut({ scope: 'others' })).then(() => 'Password changed. Your other browsers are logged out.', () => 'Password changed, but your other browsers could not be logged out. Use This session below.')
      close(said)
    })
  }
  return (
    <Section id="password" sub="Used with your email at every sign-in. This page never stores or shows it.">
      {open ? (
        <form className="ac-form narrow" onSubmit={submit} noValidate>
          <input type="text" name="username" autoComplete="username" value={user.email} readOnly hidden />
          {reset ? null : box('current', 'Current password', 'current-password', { name: 'current', autoFocus: true })}
          <div className="ac-new">
            {box('next', 'New password', 'new-password', { name: 'next', autoFocus: reset, children: <button type="button" className="icon-btn" aria-pressed={show} aria-label="Show passwords" onClick={() => setShow(!show)}>{show ? <EyeOff /> : <Eye />}</button> })}
            <div className="ac-strength" data-score={strength.score}><span aria-hidden><i /><i /><i /><i /></span><p role="status">{strength.word ? <><strong>{strength.word}</strong>{strength.word === 'Too short' ? '' : ' password'}. {strength.tip}</> : 'Use 8 characters or more. Longer is stronger.'}</p></div>
          </div>
          {box('again', 'New password again', 'new-password', { name: 'again' })}
          {emailed ? box('nonce', 'Code from your email', 'one-time-code', { name: 'nonce', type: 'text', inputMode: 'numeric', autoFocus: true, hint: `You signed in a while ago, so we sent a code to ${user.email} to check it is you.` }) : null}
          <label className="ac-check"><input type="checkbox" checked={others} onChange={(e) => setOthers(e.target.checked)} /><span>Log out my other browsers and devices</span></label>
          <Problem>{task.error}</Problem>
          <div className="actions"><button className="btn primary" disabled={task.busy || (emailed && !value.nonce.trim())}>{task.busy ? 'Changing' : 'Change password'}</button><button type="button" className="btn" disabled={task.busy} onClick={() => close()}>Cancel</button></div>
        </form>
      ) : (
        <Row title="Change your password" note={reset ? 'You came in from an emailed link, so you can set a new one without the old.' : 'You need the one you use now. If you forgot it, use the reset email under Recovery.'}><button type="button" className="btn" ref={button} onClick={() => { setDone(''); setOpen(true) }}>Change password</button></Row>
      )}
      <p className="ac-done" role="status">{done ? <><Check aria-hidden />{done}</> : null}</p>
    </Section>
  )
}

function Recovery({ account: { user, factors, ask, load }, setup, start, starting }) {
  const [asking, setAsking] = useState(false)
  const [sent, setSent] = useState(false)
  const task = useTask()
  const backups = factors.length - 1
  const send = () => task.run(async () => {
    await ask((auth) => auth.resetPasswordForEmail(user.email, { redirectTo: `${window.location.origin}/admin/account` }))
    setSent(true)
    load()
  })
  return (
    <Section id="recovery" sub="Two ways back in, one for each thing you could lose.">
      <Row title={<>If you forget your password<State on={user.email_confirmed_at}>{user.email_confirmed_at ? 'Ready' : 'Email not confirmed'}</State></>} note={sent ? `Sent to ${user.email}. Open the link to choose a new password.` : `A reset link goes to ${user.email}.`}>
        <button type="button" className="btn" disabled={task.busy} onClick={() => setAsking(true)}>{task.busy ? 'Sending' : sent ? 'Send again' : 'Email me a reset link'}</button>
      </Row>
      <Problem>{task.error}</Problem>
      <Row title={<>If you lose your phone{factors.length ? <State on={backups > 0}>{backups > 0 ? 'Ready' : 'No backup'}</State> : null}</>}
        note={!factors.length ? 'Nothing to recover while two-factor login is off.' : backups > 0 ? 'Your backup authenticator signs you in too. Keep it on a different device.' : 'Add a second authenticator on another device. Without one, only your Supabase dashboard can turn two-factor off.'}>
        {factors.length ? <button type="button" className="btn" disabled={Boolean(setup) || starting.busy} onClick={start}>Add a backup</button> : null}
      </Row>
      {asking ? <Confirm title="Email yourself a reset link?" action="Send link" body={`It goes to ${user.email}. Anyone who opens it can choose a new password, so use it only from your own inbox. Your password stays the same until you do.`} onConfirm={send} onClose={() => setAsking(false)} /> : null}
    </Section>
  )
}

const LEAVE = {
  local: { title: 'Log out of this browser?', action: 'Log out', body: 'You go to the sign-in page. Changes you have not saved on other admin pages are lost. Your other browsers stay signed in.' },
  others: { title: 'Log out your other browsers?', action: 'Log out others', body: 'Every other browser and device has to sign in again. One that is open now can keep working until its pass runs out, usually within an hour. This browser stays signed in.' },
  global: { title: 'Log out everywhere?', action: 'Log out everywhere', body: 'Every browser and device has to sign in again, this one included. Use this if you think someone else has got in, and change your password first.' },
}
function Session({ account: { claims, ask } }) {
  const { toast } = useStore()
  const navigate = useNavigate()
  const [asking, setAsking] = useState(null)
  const task = useTask()
  const { browser, os, kind } = deviceOf(navigator.userAgent, navigator.maxTouchPoints)
  const since = startedAt(claims)
  const leave = (scope) => task.run(async () => {
    await ask((auth) => auth.signOut({ scope }))
    if (scope === 'others') toast('Your other browsers are logged out')
    else navigate('/admin/login')
  })
  const facts = [['Signed in', since ? <>{when(since)} <span className="muted">(<Ago at={since} />)</span></> : null], ['Browser', browser], ['System', os && `${os}, ${kind}`], ['Checked with', `${fromEmailLink(claims) ? 'Emailed link' : 'Password'}${claims.aal === 'aal2' ? ' and authenticator code' : ''}`]]
  return (
    <Section id="session" sub="The browser you are using now.">
      <div className="ac-facts"><dl className="four">{facts.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl><State on>Active now</State></div>
      <Row title="This browser" note="Your other browsers stay signed in."><button type="button" className="btn" disabled={task.busy} onClick={() => setAsking('local')}>Log out</button></Row>
      <Row title="Your other browsers and devices" note="The sign-in service does not say how many there are, but it can log them all out."><button type="button" className="btn" disabled={task.busy} onClick={() => setAsking('others')}>Log out others</button></Row>
      <Row title="Everywhere" note="This browser and all the others."><button type="button" className="btn" disabled={task.busy} onClick={() => setAsking('global')}>Log out everywhere</button></Row>
      <Problem>{task.error}</Problem>
      {asking ? <Confirm {...LEAVE[asking]} onConfirm={() => leave(asking)} onClose={() => setAsking(null)} /> : null}
    </Section>
  )
}

const KIND = { in: LogIn, code: Smartphone, factor: ShieldCheck, mail: Mail, made: UserRound }
function Activity({ account: { user, factors, claims } }) {
  return (
    <Section id="activity" sub="The dates your sign-in service keeps for this account.">
      <ol className="ac-time">
        {activityOf(user, factors, claims).map(({ what, where, at, kind }) => { const Icon = KIND[kind]; return <li key={what + at}><Icon aria-hidden /><div><strong>{what}</strong><p>{where}</p></div><time dateTime={at}>{when(at)}</time></li> })}
      </ol>
      <p className="st-foot">Failed attempts, older sign-ins, password changes and locations are not available to this page, so they are not listed. Supabase keeps its own log under Authentication in its dashboard.</p>
    </Section>
  )
}

export default function Account() {
  const account = useAccount()
  const { state, user, factors, ask, load } = account
  const [setup, setSetup] = useState(null)
  const starting = useTask()
  const navigate = useNavigate()
  const reset = state === 'ready' && fromEmailLink(account.claims)
  /* A reset link cannot end in #password: the sign-in service puts its own part there. */
  useEffect(() => { if (reset) navigate('#password', { replace: true }) }, [reset, navigate])
  /* The browser may still hold the ended session, and the sign-in page would send it straight back. */
  const leave = async () => { await supabase.auth.signOut({ scope: 'local' }); navigate('/admin/login') }
  const on = factors?.length > 0

  const start = () => starting.run(async () => {
    /* A setup that was left half way would block a new one. */
    const { all } = await ask((auth) => auth.mfa.listFactors())
    for (const f of all) if (f.factor_type === 'totp' && f.status !== 'verified') await ask((auth) => auth.mfa.unenroll({ factorId: f.id }))
    const { id, totp } = await ask((auth) => auth.mfa.enroll({ factorType: 'totp', issuer: 'Portfolio admin', friendlyName: nextName(factors) }))
    setSetup({ id, qr: totp.qr_code, secret: totp.secret, first: !factors.length })
    document.getElementById('set-two-factor')?.scrollIntoView({ block: 'start' })
  })
  const stop = (done) => {
    /* If this fails, the next start clears it. */
    if (!done) ask((auth) => auth.mfa.unenroll({ factorId: setup.id })).catch(() => {})
    setSetup(null)
    document.querySelector('#set-two-factor h2')?.focus({ preventScroll: true })
  }

  return (
    <Frame title="Account profile" sub="Manage your identity, sign-in preferences, and account security."
      actions={state === 'ready' ? <span className="ac-guard" data-on={on ? '' : undefined}><ShieldCheck aria-hidden />{on ? 'Password and code' : 'Password only'}</span> : null} ready={state === 'ready'}>
      {state === 'loading' ? <div className="skeleton" style={{ height: 480 }} aria-label="Loading your account" role="status" /> : null}
      {state === 'failed' ? <div className="panel ac-stop" role="alert"><h2>Your account did not load</h2><p>{account.error}</p><button type="button" className="btn primary" onClick={load}>Try again</button></div> : null}
      {state === 'ended' ? <div className="panel ac-stop" role="alert"><h2>Your session has ended</h2><p>Sign in again to see or change your account. Nothing you were editing here was saved.</p><button type="button" className="btn primary" onClick={leave}>Sign in</button></div> : null}
      {state === 'ready' ? (
        <>
          <Overview user={user} factors={factors} />
          <Details account={account} />
          <TwoFactor account={account} setup={setup} start={start} stop={stop} starting={starting} />
          <Password account={account} />
          <Recovery account={account} setup={setup} start={start} starting={starting} />
          <Session account={account} />
          <Activity account={account} />
        </>
      ) : null}
    </Frame>
  )
}
