import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { stateText } from '../healthChecks'
import { useStore } from '../store'
import { Ago } from '../ui'
import { runChecks, useChecks } from '../useObservatory'
import { Row, Section, Switch } from './controls'

export function PublicSite() {
  const { checks, busy } = useChecks()
  const last = checks.findLast((c) => c.service === 'website')
  const checking = busy.includes('website')
  useEffect(() => { if (!last) runChecks(['website']) }, [last])
  return (
    <Section id="site" scope="public" sub="Visitors see changes the next time they load a page.">
      <Row title={<><i className="st-light" data-state={last?.status ?? 'none'} aria-hidden />{last?.status === 'operational' ? 'Online' : stateText(last, checking)}</>}
        note={last ? <>{last.error ?? `The home page at ${window.location.host} answered in ${last.ms} ms`}, checked <Ago at={last.t} /></> : 'Loading the home page to see if it answers'}>
        <button type="button" className="btn" disabled={checking} onClick={() => runChecks(['website'])}>{checking ? 'Checking' : 'Check again'}</button>
      </Row>
      <p className="st-foot">The site is public whenever it is online. There is no separate publish step: what you save in the other admin pages is what visitors get. To keep one project, post or role private, hide it on its own page.</p>
    </Section>
  )
}

export function ContactForm() {
  const { flags, flagSave, failed, reload, setFlag, sendTestMessage, toast, complain } = useStore()
  const navigate = useNavigate()
  const [sending, setSending] = useState(false)
  const on = Boolean(flags.contactForm)
  const known = flags.contactForm !== null
  const change = (contactForm) => { setFlag({ contactForm }); toast(contactForm ? 'Contact form turned on' : 'Contact form turned off', () => setFlag({ contactForm: !contactForm })) }
  const test = async () => {
    setSending(true)
    try {
      const id = await sendTestMessage()
      toast('Test message is in your inbox')
      navigate(`/admin/messages?id=${id}`)
    } catch (e) {
      complain(e, 'The test message could not be sent.')
      setSending(false)
    }
  }
  return (
    <Section id="contact" scope="public" sub="The form on your contact page.">
      <Switch title="Accept messages" checked={on} disabled={!known} onChange={change}
        note={!known ? 'This setting could not be read, so it cannot be changed here.' : flagSave.how === 'failed' ? 'Not saved yet, so visitors still get the earlier setting.' : on ? 'Visitors can write to you, and messages arrive in your inbox.' : 'Visitors see: “The form is offline right now. Email and LinkedIn above still work.”'} />
      {known ? null : <div className="st-row"><p role="alert">{failed.flags || 'The database has no contact form setting. Run supabase/sql/p2-02-security-reliability.sql to add it.'}</p><button type="button" className="btn" onClick={() => reload(['flags'])}>Try again</button></div>}
      <Row title="Send a test message" note={!known ? 'Available once the switch above can be read.' : on ? 'Adds one message to your inbox, the way the form does. Delete it when you are done.' : 'Turn the form on first.'}>
        <button type="button" className="btn" disabled={!on || sending} onClick={test}>{sending ? 'Sending' : 'Send test'}</button>
      </Row>
    </Section>
  )
}
