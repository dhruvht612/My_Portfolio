import { projectSchema } from '../schemas/project.schema'
import { byOrder } from './experienceData'
import { missing } from './insights'

export const STATUS = {
  complete: ['Complete', (p) => !missing('projects', p).length],
  gaps: ['Needs attention', (p) => missing('projects', p).length > 0],
  visible: ['Visible on site', (p) => !p.hidden],
  hidden: ['Hidden from site', (p) => Boolean(p.hidden)],
  featured: ['Featured', (p) => Boolean(p.featured)],
}

export const SORTS = {
  order: ['Display order', byOrder],
  title: ['Name', (a, b) => a.title.localeCompare(b.title)],
  gaps: ['Needs most work', (a, b) => missing('projects', b).length - missing('projects', a).length || byOrder(a, b)],
  tech: ['Most technologies', (a, b) => b.tech.length - a.tech.length || byOrder(a, b)],
}

export function filterProjects(rows, { query = '', facet, tech, status, gap, sort = 'order' }) {
  const q = query.trim().toLowerCase()
  return rows.filter((p) => (
    (!q || [p.title, p.description, p.badge, ...p.tech, ...p.categories].join(' ').toLowerCase().includes(q))
    && (!facet || p.categories.includes(facet))
    && (!tech || p.tech.includes(tech))
    && (!STATUS[status] || STATUS[status][1](p))
    && (!gap || missing('projects', p).some((c) => c.key === gap))
  )).sort((SORTS[sort] ?? SORTS.order)[1])
}

/* The live admin's own rules, with its messages in plain words. */
const RULES = projectSchema.pick({ title: true, description: true, live_url: true, code_url: true })
const FIELDS = {
  title: ['title', 'Enter a title.'],
  description: ['description', 'Enter a description.'],
  live_url: ['live', 'Enter a full address, starting with https://'],
  code_url: ['code', 'Enter a full address, starting with https://'],
}
export function problems(draft) {
  const text = (key) => (draft[key] ?? '').trim()
  const result = RULES.safeParse({ title: text('title'), description: text('description'), live_url: text('live'), code_url: text('code') })
  return result.success ? {} : Object.fromEntries(result.error.issues.map((i) => FIELDS[i.path[0]]))
}
