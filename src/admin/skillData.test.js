import { expect, it } from 'vitest'
import { skillGroups } from '../data/skills'
import { assign, boxOf, clusters, layout, moveInGroup, nearest, problems } from './skillData'

const skills = skillGroups.flatMap((g) => g.items.map((x) => ({ ...x, title: x.name, group: g.title }))).map((x, i) => ({ ...x, id: `s${i}`, order: i + 1 }))
const groups = [...new Set(skills.map((s) => s.group))].map((title, i) => ({ id: `g${i}`, title, order: i + 1 }))
const all = clusters(groups, skills)

const collisions = ({ nodes }) => nodes.flatMap((a, i) => nodes.slice(i + 1).filter((b) => {
  const [p, q] = [boxOf(a), boxOf(b)]
  return Math.min(p[2], q[2]) - Math.max(p[0], q[0]) > 0 && Math.min(p[3], q[3]) - Math.max(p[1], q[1]) > 0
}).map((b) => `${a.title}/${b.title}`))

it('keeps every skill in its own group, both SQL entries included', () => {
  expect(all.map((c) => c.rows.length)).toEqual([8, 7, 5, 9])
  expect(layout(all, 800).nodes).toHaveLength(29)
  expect(all.filter((c) => c.rows.some((x) => x.title === 'SQL')).map((c) => c.group.title)).toEqual(['Programming', 'Databases & Tools'])
})

it('never overlaps labels or leaves the canvas, as widths change and groups grow', () => {
  const many = Array.from({ length: 40 }, (_, i) => ({ id: `x${i}`, title: `Long skill ${i}`, group: 'Programming', level: ['Expert', 'Advanced', ''][i % 3], order: i }))
  for (const width of [620, 700, 800, 1060]) {
    for (const list of [all, [all[3]], all.slice(0, 3), clusters(groups, [...skills, ...many])]) {
      const map = layout(list, width)
      expect(collisions(map)).toEqual([])
      for (const n of map.nodes) {
        const b = boxOf(n)
        expect(b[0] >= 0 && b[2] <= width && b[1] >= 0 && b[3] <= map.height).toBe(true)
      }
    }
  }
})

it('filters, and shows an empty group only when nothing is filtered', () => {
  const more = [...groups, { id: 'g9', title: 'New', order: 9 }]
  expect(clusters(more, skills)).toHaveLength(5)
  expect(clusters(more, skills, { level: 'Expert' }).map((c) => c.rows.length)).toEqual([3, 3])
  expect(clusters(more, skills, { query: 'sql' })).toHaveLength(2)
})

it('moves skills between and within groups without touching the rest', () => {
  const sql = skills.find((x) => x.title === 'SQL')
  const next = assign(skills, [sql.id], 'Databases & Tools')
  expect(next).toHaveLength(29)
  expect(clusters(groups, next)[3].rows.map((x) => x.title).filter((t) => t === 'SQL')).toHaveLength(2)
  expect(clusters(groups, next)[3].rows.at(-1).id).toBe(sql.id)
  expect(clusters(groups, moveInGroup(skills, skills[1].id, -1))[0].rows.slice(0, 2).map((x) => x.title)).toEqual(['Java', 'Python'])
})

it('checks names and groups', () => {
  expect(problems('skills', { title: ' ', group: 'Nope' }, { groups })).toMatchObject({ title: expect.any(String), group: expect.any(String) })
  expect(problems('groups', { title: 'programming' }, { groups }).title).toMatch(/Another/)
  expect(problems('groups', { ...groups[0] }, { groups })).toEqual({})
})

it('finds the star in the direction of the arrow', () => {
  const p = [{ x: 0, y: 0 }, { x: 50, y: 5 }, { x: 20, y: 90 }]
  expect(nearest(p, p[0], 'ArrowRight')).toBe(p[1])
  expect(nearest(p, p[0], 'ArrowDown')).toBe(p[2])
  expect(nearest(p, p[0], 'ArrowLeft')).toBeNull()
})
