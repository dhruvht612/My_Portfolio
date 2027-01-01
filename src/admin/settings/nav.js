import { Database, Eye, Globe, Grid2x2, History, Image, Keyboard, KeyRound, LayoutDashboard, LifeBuoy, Mail, MonitorCheck, Palette, PanelLeft, RotateCcw, Rocket, Rows3, ShieldCheck, Sparkles, UserRound, Zap } from 'lucide-react'

/* The two Settings pages, account and everything else: their sections in order. `id` is the address after the #. */
const ACCOUNT = '/admin/account'
const SETTINGS = '/admin/settings'
export const GROUPS = [
  { title: 'Account profile', note: 'Identity, sign-in and security', page: ACCOUNT, items: [{ id: 'details', label: 'Personal information', icon: UserRound }, { id: 'two-factor', label: 'Two-factor login', icon: ShieldCheck }, { id: 'password', label: 'Password', icon: KeyRound }, { id: 'recovery', label: 'Recovery', icon: LifeBuoy }, { id: 'session', label: 'This session', icon: MonitorCheck }, { id: 'activity', label: 'Security activity', icon: History }] },
  { title: 'Website', note: 'Public site and contact form', page: SETTINGS, items: [{ id: 'site', label: 'Public site', icon: Globe }, { id: 'contact', label: 'Contact form', icon: Mail }] },
  { title: 'Appearance', note: 'Theme, spacing and motion', page: SETTINGS, items: [{ id: 'presets', label: 'Presets', icon: Sparkles }, { id: 'themes', label: 'Themes', icon: Palette }, { id: 'backgrounds', label: 'Backgrounds', icon: Image }, { id: 'interface', label: 'Interface', icon: Rows3 }, { id: 'motion', label: 'Motion', icon: Zap }] },
  { title: 'Workspace', note: 'Sidebar, opening page and dashboard', page: SETTINGS, items: [{ id: 'sidebar', label: 'Sidebar', icon: PanelLeft }, { id: 'opening', label: 'Opening the admin', icon: Rocket }, { id: 'layouts', label: 'Dashboard layouts', icon: LayoutDashboard }, { id: 'widgets', label: 'Widgets', icon: Grid2x2 }] },
  { title: 'Advanced', note: 'Reset, shortcuts and privacy', page: SETTINGS, items: [{ id: 'reset', label: 'Reset', icon: RotateCcw }, { id: 'shortcuts', label: 'Keyboard shortcuts', icon: Keyboard }, { id: 'data', label: 'Data and privacy', icon: Database }] },
]
export const SECTIONS = GROUPS.flatMap((g) => g.items.map((s) => ({ ...s, page: g.page })))
export const addressOf = (id) => `${SECTIONS.find((s) => s.id === id).page}#${id}`
export const PreviewIcon = Eye

/* What search finds: the setting, the section it is in, and other words for it. */
export const FIND = [
  { label: 'Name and email', to: 'details', words: 'account profile personal information identity avatar' },
  { label: 'Two-factor login', to: 'two-factor', words: '2fa mfa authenticator code security qr' },
  { label: 'Change password', to: 'password', words: 'security sign-in' },
  { label: 'Account recovery', to: 'recovery', words: 'forgot password lost phone backup' },
  { label: 'Log out', to: 'session', words: 'session sign out other browsers devices everywhere' },
  { label: 'Security activity', to: 'activity', words: 'sign-ins history log' },
  { label: 'Website status', to: 'site', words: 'online available public visitors published' },
  { label: 'Contact form', to: 'contact', words: 'messages enable disable email test' },
  { label: 'Appearance presets', to: 'presets', words: 'focus executive paper studio minimal mode' },
  { label: 'Theme', to: 'themes', words: 'dark light colours colors monochrome midnight paper carbon' },
  { label: 'Theme Lab', to: 'themes', words: 'customize contrast border corner radius cards rounded' },
  { label: 'Background', to: 'backgrounds', words: 'silk contours dither threads grid smoke texture wallpaper' },
  { label: 'Row spacing', to: 'interface', words: 'density compact comfortable' },
  { label: 'Table spacing', to: 'interface', words: 'density compact comfortable' },
  { label: 'Page descriptions', to: 'interface', words: 'hints help text subtitle' },
  { label: 'Motion', to: 'motion', words: 'animation reduced accessibility' },
  { label: 'Sidebar', to: 'sidebar', words: 'collapsed expanded navigation menu' },
  { label: 'Opening page', to: 'opening', words: 'landing start home last visited' },
  { label: 'Dashboard layout', to: 'layouts', words: 'preset arrangement standard compact analytics minimal' },
  { label: 'Dashboard widgets', to: 'widgets', words: 'hide show order visibility' },
  { label: 'Reset settings', to: 'reset', words: 'default restore clear' },
  { label: 'Keyboard shortcuts', to: 'shortcuts', words: 'keys' },
  { label: 'What is stored, and where', to: 'data', words: 'privacy browser storage scope' },
]
export function search(query) {
  /* A word counts from its start, so "reset" does not find "presets". */
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  return words.length ? FIND.filter((f) => words.every((w) => ` ${f.label} ${f.words}`.toLowerCase().includes(` ${w}`))) : []
}
