import { readFileSync } from 'node:fs'
import { beforeEach, expect, test, vi } from 'vitest'
import { APPEARANCE, backdropColours, changes, CHOICES, clean, DEFAULTS, defaultsFor, lookColours, lookVars, mix, openingPage, PRESETS, rememberPage, WORKSPACE } from './prefs'
import { createPrefs } from './prefsStore'
import { createSaver } from './saver'
import { FIND, search, SECTIONS } from './settings/nav'
import { THEMES } from './themes'

beforeEach(() => { localStorage.clear(); vi.useRealTimers() })

const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((a, c, i) => a + c * [0.2126, 0.7152, 0.0722][i], 0)
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }

test('text stays readable in every theme, whatever Theme Lab is set to, and on every background', () => {
  for (const { id: theme } of THEMES) {
    for (const [level] of CHOICES.contrast[1]) {
      for (const [border] of CHOICES.border[1]) {
        const p = { ...DEFAULTS, theme, contrast: level, border }
        const c = lookColours(p)
        for (const under of [c.page, c.surface, c.raised, ...backdropColours(p)]) {
          expect(contrast(c.muted, under), `${theme} ${level}`).toBeGreaterThanOrEqual(4.5)
          expect(contrast(c.ink, under)).toBeGreaterThanOrEqual(7)
        }
      }
    }
  }
})

test('the colours code mixes from are the ones in the CSS', () => {
  const css = readFileSync('src/admin/admin.css', 'utf8') + readFileSync('src/admin/themes.css', 'utf8')
  for (const t of THEMES) {
    const start = t.id === 'mono' ? css.indexOf(':root[data-admin-theme], [data-admin-theme] {') : css.indexOf(`, [data-admin-theme='${t.id}'] {`)
    const block = css.slice(start, css.indexOf('\n}', start))
    for (const k of ['page', 'surface', 'raised', 'ink', 'muted']) expect(block, `${t.id} ${k}`).toContain(`--${k}: ${t[k]};`)
    if (t.id === 'midnight') expect(t.line).toBe(mix(t.surface, '#ffffff', 0x14 / 255))
    else expect(block).toContain(`--line: ${t.line};`)
  }
})

test('a theme left alone adds nothing, and unknown stored values fall back', () => {
  expect(lookVars(DEFAULTS)).toEqual({})
  expect(clean({ theme: 'neon', radius: 'round', density: 3, analyticsReports: [1] })).toEqual({ ...DEFAULTS, radius: 'round', analyticsReports: [1] })
  expect([clean(null), clean([]), clean('x')]).toEqual([DEFAULTS, DEFAULTS, DEFAULTS])
})

test('presets use real choices and only browser preferences', () => {
  for (const { set } of PRESETS) for (const [k, v] of Object.entries(set)) {
    expect([...APPEARANCE, 'collapsed']).toContain(k)
    expect(CHOICES[k][1].map(([x]) => x)).toContain(v)
  }
  expect(changes(DEFAULTS, { theme: 'paper', backdrop: 'Silk' })).toEqual([{ key: 'theme', name: 'Theme', from: 'Monochrome', to: 'Paper' }])
  for (const k of Object.keys(DEFAULTS)) expect([...APPEARANCE, ...WORKSPACE]).toContain(k)
})

test('the last page is remembered only when it is a real one', () => {
  rememberPage('/admin/analytics/pages/')
  rememberPage('/admin/blog/edit/7')
  expect(openingPage({ landing: 'last' })).toBe('/admin/analytics/pages')
  localStorage.setItem('admin.last', 'https://example.com')
  expect(openingPage({ landing: 'last' })).toBe('/admin')
  expect(openingPage({ landing: '/admin/projects' })).toBe('/admin/projects')
})

test('trying a look changes nothing that is saved until it is applied, and can be undone', async () => {
  vi.useFakeTimers()
  const s = createPrefs()
  s.tryOut({ theme: 'paper', backdrop: 'Silk' }, 'Paper')
  expect([s.get().prefs.theme, s.get().saved.theme, s.get().trial.set]).toEqual(['paper', 'mono', { theme: 'paper' }])
  s.setPref({ density: 'compact' })
  expect([s.get().trial.name, s.get().saved.density]).toEqual(['Paper', 'compact'])
  const undo = s.applyTrial()
  expect([s.get().trial, s.get().saved.theme, s.get().save]).toEqual([null, 'paper', 'saving'])
  await vi.advanceTimersByTimeAsync(300)
  expect([s.get().save, JSON.parse(localStorage.getItem('admin.prefs')).theme]).toEqual(['saved', 'paper'])
  undo()
  expect([s.get().saved.theme, s.get().saved.density]).toEqual(['mono', 'compact'])
  s.tryOut({ theme: 'paper' })
  s.tryOut({ theme: 'mono' })
  expect(s.get().trial).toBe(null)
})

test('a change of the setting being tried replaces the trial', () => {
  const s = createPrefs()
  s.tryOut({ theme: 'paper', motion: 'reduced' })
  s.setPref({ theme: 'carbon' })
  expect([s.get().prefs.theme, s.get().trial.set]).toEqual(['carbon', { motion: 'reduced' }])
})

test('resetting drops views of other pages but keeps saved reports', () => {
  localStorage.setItem('admin.prefs', JSON.stringify({ analytics: { preset: 7 }, analyticsReports: ['mine'], landing: 'last' }))
  const s = createPrefs()
  s.setPref(defaultsFor(WORKSPACE))
  expect([s.get().saved.analytics, s.get().saved.analyticsReports, s.get().saved.landing]).toEqual([undefined, ['mine'], '/admin'])
})

test('the sidebar opens as chosen', () => {
  localStorage.setItem('admin.prefs', JSON.stringify({ collapsed: false, sidebarStart: 'collapsed' }))
  expect(createPrefs().get().prefs.collapsed).toBe(true)
})

test('saving joins quick changes, never overlaps, keeps the newest and can be retried', async () => {
  vi.useFakeTimers()
  const written = []
  const states = []
  let running = 0
  let fail = false
  const s = createSaver(async (v) => {
    expect(++running).toBe(1)
    await new Promise((done) => setTimeout(done, 100))
    running--
    if (fail) throw new Error('offline')
    written.push(v)
  }, (how) => states.push(how), 50)
  s.push(1); s.push(2)
  await vi.advanceTimersByTimeAsync(80)
  s.push(3)
  await vi.advanceTimersByTimeAsync(400)
  expect(written).toEqual([2, 3])
  expect(states.filter((x) => x === 'saved')).toHaveLength(1)
  fail = true
  s.push(4)
  await vi.advanceTimersByTimeAsync(400)
  expect([states.at(-1), written.at(-1)]).toEqual(['failed', 3])
  fail = false
  s.retry()
  await vi.advanceTimersByTimeAsync(200)
  expect([states.at(-1), written.at(-1)]).toEqual(['saved', 4])
})

test('search finds settings by other words, and every result leads to a section', () => {
  for (const f of FIND) expect(SECTIONS.map((s) => s.id)).toContain(f.to)
  for (const q of ['theme', 'background', 'sidebar', 'motion', 'dashboard layout', 'contact form', 'dark', 'animation']) expect(search(q).length, q).toBeGreaterThan(0)
  expect(search('zzz')).toEqual([])
  expect(search('reset')[0].to).toBe('reset')
})
