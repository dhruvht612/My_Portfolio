import { pageAt } from './analytics/nav'
import { BACKDROPS } from './backdrops'
import { ALL_NAV } from './config'
import { THEMES, themeOf } from './themes'

/* What this browser remembers about the admin: names, choices and defaults. Nothing here reaches
   visitors. Saving is in prefsStore.js. */

const LOOK = {
  contrast: ['Surface contrast', [['default', 'Theme default'], ['more', 'More'], ['most', 'Most']]],
  border: ['Borders', [['soft', 'Soft'], ['default', 'Theme default'], ['strong', 'Strong']]],
  card: ['Cards', [['default', 'Theme default'], ['outline', 'Outlined'], ['lifted', 'Lifted']]],
  radius: ['Corners', [['square', 'Square'], ['default', 'Theme default'], ['round', 'Round']]],
  sidebar: ['Sidebar surface', [['default', 'Glass'], ['frosted', 'Frosted'], ['solid', 'Solid']]],
}
const SPACING = [['comfortable', 'Comfortable'], ['compact', 'Compact']]

/** { [preference]: [name, [[value, text], ...]] } */
export const CHOICES = {
  theme: ['Theme', THEMES.map((t) => [t.id, t.name])],
  ...LOOK,
  backdrop: ['Background', ['None', ...BACKDROPS].map((b) => [b, b])],
  density: ['Row spacing', SPACING],
  tables: ['Table spacing', SPACING],
  motion: ['Motion', [['system', 'Match system'], ['reduced', 'Reduced']]],
  hints: ['Page descriptions', [[true, 'Shown'], [false, 'Hidden']]],
  collapsed: ['Sidebar', [[false, 'Expanded'], [true, 'Collapsed']]],
  sidebarStart: ['Sidebar when the admin opens', [['last', 'As I left it'], ['open', 'Expanded'], ['collapsed', 'Collapsed']]],
  landing: ['Opening page', [['last', 'The last page I visited'], ...ALL_NAV.map((n) => [n.to, n.label])]],
  board: ['Opening dashboard layout', [['last', 'The last one I used'], ['overview', 'Overview'], ['analytics', 'Analytics'], ['productivity', 'Productivity'], ['custom', 'Custom']]],
}

const LOOK_DEFAULTS = Object.fromEntries(Object.keys(LOOK).map((k) => [k, 'default']))
export const DEFAULTS = {
  theme: 'mono', ...LOOK_DEFAULTS, backdrop: 'Silk', density: 'comfortable', tables: 'comfortable', motion: 'system', hints: true,
  collapsed: false, sidebarStart: 'last', landing: '/admin', board: 'last',
}
export const LOOK_KEYS = Object.keys(LOOK)
export const APPEARANCE = ['theme', ...LOOK_KEYS, 'backdrop', 'density', 'tables', 'motion', 'hints']
/* The last three belong to other pages and have no entry in DEFAULTS: clearing them brings their default back. */
export const WORKSPACE = ['collapsed', 'sidebarStart', 'landing', 'board', 'analytics', 'analyticsNav', 'educationView']
export const defaultsFor = (keys) => Object.fromEntries(keys.map((k) => [k, DEFAULTS[k]]))

/** Stored preferences made safe: an unknown value becomes the default. Keys of other pages pass through. */
export function clean(raw) {
  const kept = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const known = Object.entries(DEFAULTS).map(([k, d]) => [k, CHOICES[k][1].some(([v]) => v === kept[k]) ? kept[k] : d])
  return { ...kept, ...Object.fromEntries(known) }
}

export const wordFor = (key, value) => CHOICES[key][1].find(([v]) => v === value)?.[1] ?? 'Default'
/** What would change between two sets, in words. */
export const changes = (from, to) => Object.keys(DEFAULTS).filter((k) => k in to && to[k] !== from[k])
  .map((k) => ({ key: k, name: CHOICES[k][0], from: wordFor(k, from[k]), to: wordFor(k, to[k]) }))

export const PRESETS = [
  { id: 'focus', name: 'Focus Mode', about: 'Tight rows, no movement and the sidebar out of the way. Keeps your theme.', set: { density: 'compact', tables: 'compact', motion: 'reduced', collapsed: true, backdrop: 'None' } },
  { id: 'executive', name: 'Executive', about: 'Midnight Executive with room to breathe.', set: { theme: 'midnight', ...LOOK_DEFAULTS, density: 'comfortable', tables: 'comfortable', backdrop: 'Contours' } },
  { id: 'paper', name: 'Paper Studio', about: 'Black on white over a soft silk.', set: { theme: 'paper', ...LOOK_DEFAULTS, density: 'comfortable', tables: 'comfortable', backdrop: 'Silk' } },
  { id: 'minimal', name: 'Minimal', about: 'Monochrome on a plain page, with icons only in the sidebar.', set: { theme: 'mono', ...LOOK_DEFAULTS, motion: 'reduced', collapsed: true, backdrop: 'None' } },
]

/* Theme Lab. Colours are mixed from the theme's own, in steps small enough that text keeps its contrast
   (checked for every combination in prefs.test.js). The edges of fields and checkboxes never get softer. */
const parts = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
export const mix = (a, b, amount) => `#${parts(a).map((v, i) => Math.round(v + (parts(b)[i] - v) * amount).toString(16).padStart(2, '0')).join('')}`

export function lookColours(prefs) {
  const t = themeOf(prefs.theme)
  const step = { more: 0.04, most: 0.08 }[prefs.contrast] ?? 0
  const page = t.light ? mix(t.page, t.ink, step) : t.page
  const surface = t.light ? t.surface : mix(t.surface, t.ink, step)
  const line = mix(t.line, t.ink, step)
  return {
    page, surface, raised: mix(t.raised, t.ink, step), ink: t.ink, muted: t.muted,
    line: prefs.border === 'soft' ? mix(line, surface, 0.6) : prefs.border === 'strong' ? mix(line, t.ink, 0.25) : line,
  }
}
export const backdropColours = (prefs) => [lookColours(prefs).page, themeOf(prefs.theme).backdrop[1]]

const LOOK_VARS = ['--page', '--surface', '--raised', '--secondary', '--line', '--hairline', '--hairline-strong', '--r-panel', '--r-control']
/** Only the tokens that differ from the theme's own. */
export function lookVars(prefs) {
  const c = lookColours(prefs)
  return {
    ...(prefs.contrast !== 'default' && { '--page': c.page, '--surface': c.surface, '--raised': c.raised, '--secondary': c.muted }),
    ...((prefs.contrast !== 'default' || prefs.border !== 'default') && { '--line': c.line, '--hairline': c.line, '--hairline-strong': c.line }),
    ...({ square: { '--r-panel': '2px', '--r-control': '2px' }, round: { '--r-panel': '22px', '--r-control': '12px' } }[prefs.radius]),
  }
}
/** Attributes and style that draw any element, and all inside it, in these preferences. */
export const skin = (prefs) => ({ 'data-admin-theme': themeOf(prefs.theme).id, 'data-card': prefs.card, 'data-side': prefs.sidebar, style: lookVars(prefs) })
/** The same, on the page itself. */
export function wear(root, prefs) {
  const { style, ...attributes } = skin(prefs)
  for (const [k, v] of Object.entries(attributes)) root.setAttribute(k, v)
  for (const k of LOOK_VARS) { if (style[k]) root.style.setProperty(k, style[k]); else root.style.removeProperty(k) }
}
/** And off again: the public site has its own themes. */
export function unwear(root) {
  for (const k of ['data-admin-theme', 'data-card', 'data-side']) root.removeAttribute(k)
  for (const k of LOOK_VARS) root.style.removeProperty(k)
}

/* Where the admin opens. */
const LAST = 'admin.last'
export const isHome = (pathname) => pathname.replace(/\/+$/, '') === '/admin'
const known = (path) => ALL_NAV.some((n) => n.to === path) || Boolean(pageAt(path ?? ''))
export function rememberPage(pathname) {
  const page = pathname.replace(/\/+$/, '')
  try { if (known(page)) localStorage.setItem(LAST, page) } catch { /* storage is blocked: the dashboard opens */ }
}
export function openingPage({ landing }) {
  if (landing !== 'last') return landing
  try { const last = localStorage.getItem(LAST); return known(last) ? last : '/admin' } catch { return '/admin' }
}
