/* The themes offered in Settings. Every colour, font and shape is in CSS: the default theme in
   admin.css (:root), the others in themes.css under [data-admin-theme]. Here is what code needs:
   the colours Theme Lab mixes from (prefs.test.js checks they match the CSS), and the page and peak
   shades of the moving background. To add one: an entry here and a block of tokens in themes.css. */
export const THEMES = [
  { id: 'mono', name: 'Monochrome', about: 'Near black with soft white', page: '#080a0e', surface: '#151922', raised: '#1d222d', line: '#262c37', ink: '#e5e7eb', muted: '#a1a7b3', backdrop: ['#080a0e', '#343945'] },
  { id: 'midnight', name: 'Midnight Executive', about: 'Navy and graphite', page: '#0b0f16', surface: '#171e29', raised: '#1d2633', line: '#29303a', ink: '#edf0f5', muted: '#b0b8c5', backdrop: ['#0b0f16', '#26334a'] },
  { id: 'paper', name: 'Paper', about: 'White with black type', light: true, page: '#fafafa', surface: '#ffffff', raised: '#f2f2f2', line: '#e6e6e6', ink: '#171717', muted: '#4d4d4d', backdrop: ['#fafafa', '#cfcfcf'] },
  { id: 'carbon', name: 'Carbon', about: 'Flat charcoal with thin outlines', page: '#171717', surface: '#171717', raised: '#222222', line: '#323232', ink: '#fafafa', muted: '#bababa', backdrop: ['#171717', '#404040'] },
]
export const themeOf = (id) => THEMES.find((t) => t.id === id) ?? THEMES[0]
