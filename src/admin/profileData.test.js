import { beforeEach, expect, test } from 'vitest'
import { moved, problems, publicStory, readDraft, rebase, tidy, writeDraft } from './profileData'

const original = { name: 'A', photo: '/p.png', roles: ['r'], story: ['s'], interests: [], facts: [], badges: [], github: '', linkedin: '', instagram: '', email: '', resume: '' }
beforeEach(() => localStorage.clear())

test('an old tab does not put old values back', () => {
  const saved = { ...original, name: 'Newer' }
  const r = rebase({ base: original, value: { ...original, github: 'https://x.dev' } }, saved)
  expect(r.clashes).toEqual([])
  expect(r.value).toEqual({ ...original, name: 'Newer', github: 'https://x.dev' })
})

test('the same field changed in both places is reported, not overwritten', () => {
  const r = rebase({ base: original, value: { ...original, name: 'Mine' } }, { ...original, name: 'Theirs' })
  expect(r.clashes).toEqual(['name'])
  expect(r.value.name).toBe('Mine')
  /* and stays reported on a second pass */
  expect(rebase(r, { ...original, name: 'Theirs' }).clashes).toEqual(['name'])
})

test('a draft survives a reload and still notices newer saves', () => {
  writeDraft({ base: original, value: { ...original, story: ['draft'] } })
  expect(readDraft(original).value.story).toEqual(['draft'])
  expect(readDraft({ ...original, story: ['theirs'] }).clashes).toEqual(['story'])
  writeDraft({ base: original, value: original })
  expect(readDraft(original).value).toEqual(original)
})

test('unreadable storage falls back to the saved profile', () => {
  localStorage.setItem('admin.profile.draft', '{oops')
  expect(readDraft(original).value).toEqual(original)
})

test('checks', () => {
  expect(problems(original)).toEqual({})
  expect(Object.keys(problems({ ...original, name: ' ', roles: [''], github: 'javascript:alert(1)', email: 'x', badges: ['no'], facts: [{ title: '', copy: 'text' }] })).sort()).toEqual(['badges', 'email', 'facts', 'github', 'name', 'roles'])
  expect(tidy({ ...original, roles: [' a ', ''], facts: [{ title: '', copy: '' }] })).toMatchObject({ roles: ['a'], facts: [] })
  expect(moved(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a'])
  expect(publicStory(['Hey there!', 'Himalaya'])).toEqual(['Himalaya'])
})
