import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { useAuth } from './useAuth'

const h = vi.hoisted(() => ({ level: null, rpc: vi.fn() }))
vi.mock('../lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabase: {
    rpc: h.rpc,
    auth: {
      getSession: async () => ({ data: { session: { access_token: `x.${btoa('{"aal":"aal1"}')}.x`, user: { id: 'u1' } } } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      mfa: { getAuthenticatorAssuranceLevel: async () => ({ data: h.level }) },
    },
  },
}))
beforeEach(() => h.rpc.mockReset().mockResolvedValue({ data: true, error: null }))

const settle = async () => {
  const { result } = renderHook(() => useAuth())
  await waitFor(() => expect(result.current.loading).toBe(false))
  await waitFor(() => expect(result.current.session).not.toBeNull())
  await waitFor(() => expect(result.current.loading).toBe(false))
  return result.current
}

it('a password-only session is not admin when a two-factor code is due', async () => {
  h.level = { currentLevel: 'aal1', nextLevel: 'aal2' }
  expect(await settle()).toMatchObject({ isAdmin: false, mfaRequired: true })
})

it('is admin with no second factor set up, or once the code is entered', async () => {
  h.level = { currentLevel: 'aal1', nextLevel: 'aal1' }
  expect(await settle()).toMatchObject({ isAdmin: true, mfaRequired: false })
  h.level = { currentLevel: 'aal2', nextLevel: 'aal2' }
  expect(await settle()).toMatchObject({ isAdmin: true, mfaRequired: false })
})

it('is not admin when the server says no', async () => {
  h.level = { currentLevel: 'aal1', nextLevel: 'aal1' }
  h.rpc.mockResolvedValue({ data: false, error: null })
  expect(await settle()).toMatchObject({ isAdmin: false, mfaRequired: false })
})
