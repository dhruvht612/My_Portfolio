import { useState } from 'react'
import { SHORTCUTS } from '../config'
import { resetAll } from '../layouts'
import { APPEARANCE, defaultsFor, DEFAULTS, WORKSPACE } from '../prefs'
import { look, useStore } from '../store'
import { Confirm } from '../ui'
import { useLayouts } from '../useLayouts'
import { Row, Scope, Section } from './controls'
import { useLook } from './useLook'

/** Browser preferences back to their defaults. Returns a function that undoes it. */
function resetPrefs(keys) {
  const { saved } = look.get()
  look.setTrial(null)
  look.setPref(defaultsFor(keys))
  return () => look.setPref(Object.fromEntries(keys.map((k) => [k, saved[k]])))
}

const RESETS = [
  { id: 'appearance', title: 'Appearance', note: 'Theme, Theme Lab, background, spacing, motion and page descriptions.', run: () => resetPrefs(APPEARANCE) },
  { id: 'workspace', title: 'Workspace', note: 'Sidebar, opening page, opening layout, and the dates, filters and views you left on Analytics and Education.', run: () => resetPrefs(WORKSPACE) },
  { id: 'layouts', title: 'Dashboard layouts', note: 'All four dashboard tabs and the analytics overview. Widgets you added, hid, moved or resized go back to where they started.', run: resetAll },
  { id: 'all', title: 'Everything above', note: 'Appearance, workspace and dashboard layouts together.', run: () => { const back = [resetPrefs([...APPEARANCE, ...WORKSPACE]), resetAll()]; return () => back.forEach((f) => f()) } },
]

export function Reset() {
  const { toast } = useStore()
  const { saved } = useLook()
  const { data } = useLayouts()
  const [asking, setAsking] = useState(null)
  const differs = (keys) => keys.some((k) => saved[k] !== DEFAULTS[k])
  const [appearance, workspace, layouts] = [differs(APPEARANCE), differs(WORKSPACE), Object.keys(data.boards).length > 0]
  const changed = { appearance, workspace, layouts, all: appearance || workspace || layouts }
  return (
    <Section id="reset" scope="browser" sub="Go back to how things came. None of these touch your website, your content or your saved reports.">
      {RESETS.map((r) => (
        <Row key={r.id} title={r.title} note={r.note}><button type="button" className="btn" disabled={!changed[r.id]} onClick={() => setAsking(r)}>{changed[r.id] ? 'Reset' : 'At default'}<span className="sr-only">: {r.title}</span></button></Row>
      ))}
      {asking ? <Confirm title={asking.id === 'all' ? 'Reset all browser preferences?' : `Reset ${asking.title.toLowerCase()}?`} body={`${asking.note} Your public website settings and your content stay as they are.`} action="Reset" onConfirm={() => toast(asking.id === 'all' ? 'All browser preferences reset' : `${asking.title} reset`, asking.run())} onClose={() => setAsking(null)} /> : null}
    </Section>
  )
}

export function Shortcuts() {
  return (
    <Section id="shortcuts" sub="On a Mac, use Command instead of Ctrl.">
      <ul className="st-keys">{SHORTCUTS.map(([what, keys]) => <li key={what}><span>{what}</span><span>{(keys === 'Arrow keys' ? [keys] : keys.split(' ')).map((k) => <kbd key={k}>{k}</kbd>)}</span></li>)}</ul>
    </Section>
  )
}

const KEPT = [
  ['public', 'Public website settings', 'The contact form switch. Kept with the website, so it applies to every visitor and every device.'],
  ['browser', 'Browser preferences', 'Appearance, sidebar and opening page. Kept in this browser: another computer or browser starts with the defaults.'],
  ['layouts', 'Dashboard layouts', 'Where your widgets are. Kept in this browser, apart from your other preferences, so each can be reset alone.'],
]

export function Data() {
  return (
    <Section id="data" sub="Three kinds of settings, and who each one affects.">
      <ul className="st-kinds">{KEPT.map(([scope, title, note]) => <li key={scope}><Scope of={scope} /><strong>{title}</strong><p>{note}</p></li>)}</ul>
      <p className="st-foot">Browser preferences are choices only: no passwords, messages or visitor details. Clearing this site’s data in your browser removes them.</p>
    </Section>
  )
}
