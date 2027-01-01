import { toCsv } from './data'

export const fileName = (title, { from, to }) => `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${from}-to-${to}.csv`
/** Saves rows as a CSV file. The mark at the start tells Excel the text is UTF-8. */
export function download(name, { columns, rows }) {
  const url = URL.createObjectURL(new Blob(['\ufeff', toCsv(columns, rows)], { type: 'text/csv;charset=utf-8' }))
  Object.assign(document.createElement('a'), { href: url, download: name }).click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
