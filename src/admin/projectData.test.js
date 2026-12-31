import { describe, expect, it } from 'vitest'
import { projects } from '../data/projects'
import { filterProjects, problems } from './projectData'

const p = (over) => ({ title: 'A', description: 'd', image: 'i', code: 'c', tech: [], categories: [], ...over })
const titles = (rows, how) => filterProjects(rows, how).map((x) => x.title)

describe('project library', () => {
  const rows = [
    p({ title: 'Beta', order: 2, tech: ['React', 'Vite'], categories: ['react'] }),
    p({ title: 'Alpha', order: 3, code: '', hidden: true }),
    p({ title: 'Gamma', order: 1, featured: true, tech: ['Java'], categories: ['java'] }),
  ]
  it('sorts', () => {
    expect(titles(rows, {})).toEqual(['Gamma', 'Beta', 'Alpha'])
    expect(titles(rows, { sort: 'title' })).toEqual(['Alpha', 'Beta', 'Gamma'])
    expect(titles(rows, { sort: 'gaps' })[0]).toBe('Alpha')
    expect(titles(rows, { sort: 'tech' })[0]).toBe('Beta')
  })
  it('filters, and filters combine', () => {
    expect(titles(rows, { query: 'vite' })).toEqual(['Beta'])
    expect(titles(rows, { facet: 'java' })).toEqual(['Gamma'])
    expect(titles(rows, { status: 'hidden' })).toEqual(['Alpha'])
    expect(titles(rows, { status: 'complete' })).toEqual(['Gamma', 'Beta'])
    expect(titles(rows, { gap: 'code' })).toEqual(['Alpha'])
    expect(titles(rows, { tech: 'React', status: 'featured' })).toEqual([])
  })
  it('applies the live admin rules', () => {
    expect(Object.keys(problems({ title: ' ', live: 'example' })).sort()).toEqual(['description', 'live', 'title'])
    expect(problems({ title: 'A', description: 'B', live: '', code: 'https://github.com/a/b' })).toEqual({})
  })
  it('accepts every bundled project', () => {
    expect(projects.length).toBeGreaterThan(0)
    for (const x of projects.map((q) => ({ title: q.title, description: q.description }))) expect(problems(x)).toEqual({})
  })
})
