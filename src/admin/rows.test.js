import { expect, test } from 'vitest'
import { clashes, fromRow, toPatch } from './rows'

const ctx = { groups: [{ id: 'g1', group_name: 'Tools' }], projects: [{ id: 'p1', title: 'Site' }] }

test('only changed columns are written', () => {
  const raw = { id: 'p1', title: 'Site', tech_stack: ['React'], live_url: '#', badge: null, is_disabled: false }
  const start = fromRow('projects', raw, ctx)
  expect(start.live).toBe('')
  expect(toPatch('projects', start, start, raw, ctx)).toEqual({})
  expect(toPatch('projects', { ...start, title: 'New', hidden: true }, start, raw, ctx)).toEqual({ title: 'New', is_disabled: true })
})

test('names shown for a group and a project are written as their ids', () => {
  const raw = { id: 's1', name: 'Git', skill_group_id: null, related_project_id: 'p1', details: ['a', 'b'] }
  const start = fromRow('skills', raw, ctx)
  expect(start).toMatchObject({ group: '', related: 'Site', details: 'a • b' })
  expect(toPatch('skills', { ...start, group: 'Tools', related: '', details: 'a • c' }, start, raw, ctx)).toEqual({ skill_group_id: 'g1', related_project_id: null, details: ['a', 'c'] })
})

test('one social link changes without touching the others, or ones this page does not know', () => {
  const raw = { id: 1, full_name: 'A', social_links: { github: 'g', linkedin: 'l', site: 's' } }
  const start = fromRow('profile', raw)
  expect(toPatch('profile', { ...start, github: 'new', email: 'e' }, start, raw)).toEqual({ social_links: { github: 'new', linkedin: 'l', site: 's', email: 'e' } })
})

test('education highlights keep their icon and turn points back into lines', () => {
  const raw = { id: 1, highlights: [{ icon: 'fas fa-x', title: 'T', description: 'one\ntwo' }] }
  const start = fromRow('education', raw)
  expect(start.highlights[0].bullets).toEqual(['one', 'two'])
  const next = { ...start, highlights: [{ ...start.highlights[0], bullets: ['one'] }] }
  expect(toPatch('education', next, start, raw)).toEqual({ highlights: [{ icon: 'fas fa-x', title: 'T', description: 'one' }] })
})

test('a new row has no picture column unless there is one', () => {
  expect(toPatch('projects', { title: 'A', image: '' }, null, null, ctx)).toEqual({ title: 'A' })
})

test('only a field changed on both sides to different values clashes', () => {
  const start = { title: 'a', text: 'b' }
  expect(clashes({ title: 'x', text: 'b' }, start, { title: 'a', text: 'c' })).toEqual([])
  expect(clashes({ title: 'x', text: 'b' }, start, { title: 'y', text: 'b' })).toEqual(['title'])
  expect(clashes({ title: 'x', text: 'b' }, start, { title: 'x', text: 'b' })).toEqual([])
})
