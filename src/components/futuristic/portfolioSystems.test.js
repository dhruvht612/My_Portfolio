import { existsSync } from 'node:fs'
import { experienceLog, featuredSystems, isRealLink, screenshotFor, skillModules, splitTitle } from './portfolioSystems'
import { projects } from '../../data/projects'
import { experienceByOrg } from '../../data/experience'
import { skillGroups } from '../../data/skills'

describe('portfolioSystems', () => {
  it('splits a project title on its dash', () => {
    expect(splitTitle('Wisely – Goal-Based Spending Tracker')).toEqual({ name: 'Wisely', tagline: 'Goal-Based Spending Tracker' })
    expect(splitTitle('Farm Flight')).toEqual({ name: 'Farm Flight', tagline: '' })
  })

  it('finds a shipped screenshot for every project except Trail', () => {
    const missing = projects.filter((p) => !screenshotFor(p)).map((p) => p.id)
    expect(missing).toEqual(['trail'])
    projects.map(screenshotFor).filter(Boolean).forEach(({ src, alt }) => {
      expect(existsSync(`public${src}`)).toBe(true)
      expect(existsSync(`public${src.replace('.webp', '-480.webp')}`)).toBe(true)
      expect(alt).toBeTruthy()
    })
  })

  it('shows the picture uploaded in the admin before a built-in one', () => {
    const image = 'https://example.com/a.png'
    expect(screenshotFor({ title: 'New – Thing', image })).toEqual({ src: image, alt: 'New screenshot' })
    expect(screenshotFor({ title: 'Wisely', image }).src).toBe(image)
    expect(screenshotFor({ title: 'Wisely' }).src).toBe('/images/projects/wisely.webp')
  })

  it('treats placeholders as missing links', () => {
    expect(isRealLink('#')).toBe(false)
    expect(isRealLink('https://github.com/yourusername/qr-code-generator')).toBe(false)
    expect(isRealLink('https://github.com/dhruvht612')).toBe(true)
  })

  it('shows the first projects in the order they are given, without hidden ones', () => {
    const shown = projects.filter((p) => !p.disabled)
    expect(featuredSystems(projects).map((s) => s.project)).toEqual(shown.slice(0, 4))
    const turned = [...projects].reverse()
    expect(featuredSystems(turned).map((s) => s.project)).toEqual([...shown].reverse().slice(0, 4))
    expect(featuredSystems([{ title: 'New' }, { title: 'Trail – Maps' }]).map((s) => [s.name, s.view])).toEqual([['New', 'health'], ['Trail', 'route']])
  })

  it('logs every role, newest first, without inventing dates', () => {
    const log = experienceLog(experienceByOrg)
    expect(log.length).toBe(experienceByOrg.reduce((n, o) => n + o.roles.length, 0))
    expect(log[0].start >= log[log.length - 1].start).toBe(true)
    const vp = log.find((r) => r.title === 'Vice President of Technology')
    expect(vp).toMatchObject({ start: '2025.11', end: '2026.01', live: false })
    expect(log.find((r) => r.title === 'Director of Outreach')).toMatchObject({ start: '2026.02', end: 'NOW', live: true })
  })

  it('logs an incoming co-op term as incoming, sorted by its season', () => {
    const [next, now] = experienceLog([
      { org: 'A', roles: [{ title: 'Now', dateRange: 'Sep 2026 - Present' }] },
      { org: 'B', roles: [{ title: 'Next', dateRange: 'Winter 2027 - Incoming' }] },
    ])
    expect(next).toMatchObject({ title: 'Next', start: '2027.01', end: 'NEXT', live: false, incoming: true })
    expect(now).toMatchObject({ title: 'Now', live: true, incoming: false })
  })

  it('builds one module per skill group plus the shipped stack', () => {
    const mods = skillModules(skillGroups, projects)
    expect(mods.slice(0, skillGroups.length).map((m) => m.title)).toEqual(skillGroups.map((g) => g.title))
    const field = mods[mods.length - 1]
    expect(field.title).toBe('Field-deployed')
    const known = new Set(skillGroups.flatMap((g) => g.items.map((i) => i.name.toLowerCase())))
    expect(field.items.every((i) => !known.has(i.name.toLowerCase()))).toBe(true)
  })
})
