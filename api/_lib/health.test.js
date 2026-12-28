import { afterEach, expect, it, vi } from 'vitest'
import handler from '../health.js'

const call = () =>
  new Promise((resolve) => {
    const res = { setHeader() {}, end: (b) => resolve([res.statusCode, JSON.parse(b).database]) }
    handler({ method: 'GET', url: '/api/health' }, res)
  })
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

it('is 200 only when the database answers', async () => {
  vi.stubEnv('VITE_SUPABASE_URL', 'https://db.example')
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'k')
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({ ok: true }).mockResolvedValueOnce({ ok: false }).mockRejectedValueOnce(new Error('x')))
  expect(await call()).toEqual([200, 'ok'])
  expect(await call()).toEqual([503, 'down'])
  expect(await call()).toEqual([503, 'down'])
  vi.stubEnv('VITE_SUPABASE_URL', '')
  expect(await call()).toEqual([503, 'not_configured'])
})
