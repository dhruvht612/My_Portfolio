import { describe, expect, it } from 'vitest'
import { experienceLog } from '../components/futuristic/portfolioSystems'
import { deriveProjectFilters, fetchPortfolioFromSupabase, normalizeBadge } from './portfolioFetchers'

/* These two are the exported surface of the Supabase -> UI mapping layer. They are
   pure, they branch heavily on shapes the database actually produces, and a schema
   change shows up here first. */

const fakeClient = (tables) => ({ from: (table) => {
  let data = tables[table] ?? (table === 'profile' || table === 'education' ? {} : [])
  const query = {
    select: () => query, order: () => query, single: () => query, maybeSingle: () => query,
    not: (column, _is, value) => { data = data.filter((r) => r[column] !== value); return query },
    then: (done) => done({ data, error: null }),
  }
  return query
} })

describe('normalizeBadge', () => {
  it('falls back to a generic badge for null and empty input', () => {
    for (const input of [null, undefined, '']) {
      expect(normalizeBadge(input)).toEqual({
        label: 'Project',
        icon: 'fas fa-code',
        gradient: 'from-slate-400 to-slate-600',
      })
    }
  })

  it('passes through an object badge', () => {
    expect(normalizeBadge({ label: 'Featured', icon: 'fas fa-star', gradient: 'from-a to-b' })).toEqual({
      label: 'Featured',
      icon: 'fas fa-star',
      gradient: 'from-a to-b',
    })
  })

  it('supplies defaults for an object missing icon and gradient', () => {
    expect(normalizeBadge({ label: 'New' })).toEqual({
      label: 'New',
      icon: 'fas fa-star',
      gradient: 'from-slate-400 to-slate-600',
    })
  })

  it('parses a plain JSON string', () => {
    expect(normalizeBadge('{"label":"Live","icon":"fas fa-bolt"}')).toMatchObject({
      label: 'Live',
      icon: 'fas fa-bolt',
    })
  })

  /* Supabase has been observed returning JSON that is itself quoted. The parser has a
     dedicated unwrap path for it; this is the case that regresses silently. */
  it('parses a quote-wrapped JSON string', () => {
    expect(normalizeBadge('"{\\"label\\":\\"Wrapped\\"}"')).toMatchObject({ label: 'Wrapped' })
  })

  it('treats an unparseable string as a label rather than throwing', () => {
    expect(() => normalizeBadge('not json at all')).not.toThrow()
    expect(normalizeBadge('not json at all').label).toBeTruthy()
  })
})

describe('deriveProjectFilters', () => {
  it('always leads with an All filter', () => {
    expect(deriveProjectFilters([])[0]).toMatchObject({ id: 'all', label: 'All' })
  })

  it('handles null and undefined without throwing', () => {
    expect(deriveProjectFilters(null)).toHaveLength(1)
    expect(deriveProjectFilters(undefined)).toHaveLength(1)
  })

  it('collects categories case-insensitively and de-duplicates them', () => {
    const filters = deriveProjectFilters([
      { categories: ['Web', 'AI'] },
      { categories: ['web', 'ai'] },
      { categories: ['Web'] },
    ])
    const ids = filters.map((f) => f.id)
    expect(ids).toContain('web')
    expect(ids).toContain('ai')
    expect(ids.filter((id) => id === 'web')).toHaveLength(1)
  })

  it('sorts categories so filter order is stable across fetches', () => {
    const ids = deriveProjectFilters([{ categories: ['zeta'] }, { categories: ['alpha'] }])
      .map((f) => f.id)
      .slice(1)
    expect(ids).toEqual([...ids].sort())
  })

  it('title-cases an unknown category and gives it a fallback icon', () => {
    const filters = deriveProjectFilters([{ categories: ['robotics'] }])
    expect(filters.find((f) => f.id === 'robotics')).toEqual({
      id: 'robotics',
      label: 'Robotics',
      icon: 'fas fa-tag',
    })
  })

  it('ignores projects with no categories and non-string entries', () => {
    expect(deriveProjectFilters([{}, { categories: [] }, { categories: [null, 42, ''] }])).toHaveLength(1)
  })
})

it('gives each role its own logo, also within one organization', async () => {
  const role = { organization: 'Org', date_range: 'Jan 2026 - Present' }
  const rows = [{ ...role, role_title: 'A', logo_url: 'https://example.com/a.webp', display_order: 1 }, { ...role, role_title: 'B', logo_url: '', display_order: 2 }]
  const { experienceByOrg } = await fetchPortfolioFromSupabase(fakeClient({ experiences: rows }))
  expect(experienceLog(experienceByOrg).map((e) => [e.title, e.logo])).toEqual([['A', 'https://example.com/a.webp'], ['B', null]])
})

it('does not ask for projects hidden in the admin, and keeps the order of the rest', async () => {
  const rows = [{ id: 'b', title: 'Second', display_order: 2 }, { id: 'x', title: 'Hidden', display_order: 0, is_disabled: true }, { id: 'a', title: 'First', display_order: 1, is_disabled: false }]
  expect((await fetchPortfolioFromSupabase(fakeClient({ projects: rows }))).projects.map((p) => p.title)).toEqual(['First', 'Second'])
})
