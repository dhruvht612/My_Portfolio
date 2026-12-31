import { finishedCount, notices, portfolioScores, recommendations, trend } from './insights'

const profile = { name: 'A', photo: 'x', roles: ['r'], story: ['s'], interests: [1], github: 'g', linkedin: 'l', email: 'e', resume: 'r' }
const project = { title: 'P', image: 'i', code: 'c', description: 'd', hidden: false }
const db = (over = {}) => ({ projects: [project], experiences: [], certifications: [], skills: [], profile, messages: [], errors: [], blog: [], ...over })

test('a complete portfolio scores 100 with nothing to recommend', () => {
  expect(portfolioScores(db()).health.pct).toBe(100)
  expect(recommendations(db())).toEqual([])
})

test('a gap lowers the score, and fixing it earns exactly the points promised', () => {
  const broken = db({ projects: [{ ...project, image: '' }] })
  const [rec] = recommendations(broken)
  const { passed, total } = portfolioScores(broken).health
  expect(rec.to).toBe('/admin/projects?gap=image')
  expect((passed / total) * 100 + rec.points).toBeCloseTo(100)
  expect(finishedCount(broken, 'projects')).toEqual({ finished: 0, total: 1 })
})

test('a role that has not started is not asked for a description', () => {
  const role = { title: 'T', bullets: [], description: '' }
  expect(recommendations(db({ experiences: [{ ...role, dates: 'Winter 2027 - Incoming' }] }))).toEqual([])
  expect(recommendations(db({ experiences: [{ ...role, dates: '2024' }] }))).toHaveLength(1)
})

test('no trend without a full earlier period to compare with', () => {
  const day = (count) => ({ count })
  expect(trend([], 1)).toBeNull()
  expect(trend([day(5)], 1)).toBeNull()
  expect(trend([day(0), day(5)], 1)).toBeNull()
  expect(trend([day(4), day(5)], 1)).toBe(25)
})

test('notices come only from unread messages, errors and drafts', () => {
  const at = '2026-01-01T00:00:00Z'
  const list = notices(db({
    messages: [{ id: 1, unread: true, name: 'V', text: '', at }, { id: 2, unread: false, at }],
    blog: [{ id: 1, published: true, at }, { id: 2, published: false, title: 'D', at }],
  }))
  expect(list.map((n) => n.id)).toEqual(['msg-1', 'draft-2'])
})
