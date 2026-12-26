import { fireEvent, render, screen } from '@testing-library/react'
import GithubHeatmap from './GithubHeatmap'
import { fetchGithub, repoFor } from '../../lib/github'

/* 2026-01-04 is a Sunday, so the 10 days fill week 0 and start week 1. */
const days = Array.from({ length: 10 }, (_, i) => ({
  date: `2026-01-${String(4 + i).padStart(2, '0')}`,
  count: i === 9 ? 3 : 0,
  level: i === 9 ? 2 : 0,
}))

describe('GithubHeatmap', () => {
  it('lays days out by weekday and starts the tab stop on the latest day', () => {
    render(<GithubHeatmap days={days} label="Contributions" />)
    const cells = screen.getAllByRole('gridcell')
    expect(cells).toHaveLength(10)
    const latest = screen.getByLabelText('3 contributions on Tuesday, January 13, 2026')
    expect(latest).toHaveAttribute('tabindex', '0')
    expect(cells.filter((c) => c.tabIndex === 0)).toHaveLength(1)
  })

  it('walks the grid with the arrow keys', () => {
    render(<GithubHeatmap days={days} label="Contributions" />)
    fireEvent.keyDown(screen.getByRole('grid'), { key: 'ArrowLeft' })
    expect(document.activeElement).toHaveAccessibleName('No contributions on Tuesday, January 6, 2026')
  })
})

describe('fetchGithub', () => {
  afterEach(() => vi.unstubAllGlobals())
  it('rejects an HTML page served in place of the API', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<!doctype html>', { status: 200, headers: { 'Content-Type': 'text/html' } })))
    await expect(fetchGithub('scope=test-html')).rejects.toMatchObject({ code: 'not_json' })
  })
})

describe('repoFor', () => {
  const overview = { username: 'dhruvht612', repos: [{ name: 'Wisely', stars: 2 }] }
  it('matches a project link to its repo, case-insensitively', () => {
    expect(repoFor('https://github.com/DhruvHT612/wisely.git', overview)).toEqual({ name: 'Wisely', stars: 2 })
  })
  it('ignores placeholders and other accounts', () => {
    expect(repoFor('#', overview)).toBeNull()
    expect(repoFor('https://github.com/someone-else/Wisely', overview)).toBeNull()
    expect(repoFor('https://github.com/dhruvht612/Wisely', null)).toBeNull()
  })
})
