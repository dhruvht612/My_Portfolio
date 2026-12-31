/* The themes offered in Settings. Every colour, font and shape is in CSS: the default theme in
   admin.css (:root), the others in themes.css under [data-admin-theme]. Only what CSS cannot
   reach is here: colours for the small preview, and the page and peak shades of the moving background.
   To add one: an entry here and a block of tokens in themes.css. */
export const THEMES = [
  { id: 'mono', name: 'Monochrome', page: '#080a0e', card: '#151922', ink: '#e5e7eb', accent: '#e5e7eb', backdrop: ['#080a0e', '#343945'] },
  { id: 'midnight', name: 'Midnight Executive', page: '#0b0f16', card: '#171e29', ink: '#edf0f5', accent: '#7897c4', backdrop: ['#0b0f16', '#26334a'] },
  { id: 'paper', name: 'Paper', page: '#fafafa', card: '#e6e6e6', ink: '#171717', accent: '#171717', backdrop: ['#fafafa', '#cfcfcf'] },
  { id: 'carbon', name: 'Carbon', page: '#171717', card: '#323232', ink: '#fafafa', accent: '#ffffff', backdrop: ['#171717', '#404040'] },
]
export const themeOf = (id) => THEMES.find((t) => t.id === id) ?? THEMES[0]
