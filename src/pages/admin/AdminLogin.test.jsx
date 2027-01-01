import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import ProtectedRoute from '../../components/admin/ProtectedRoute'
import AdminLogin from './AdminLogin'

const h = vi.hoisted(() => ({ auth: {}, verify: vi.fn(), totp: [{ id: 'f1' }] }))
vi.mock('../../hooks/useAuth', () => ({ useAuth: () => h.auth }))
vi.mock('../../lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabase: { auth: { mfa: { listFactors: async () => ({ data: { totp: h.totp } }), challengeAndVerify: h.verify } } },
}))

it('sends a password-only session from /admin to the code step, and reports a wrong code', async () => {
  h.auth = { session: {}, loading: false, configured: true, isAdmin: false, mfaRequired: true, signOut: vi.fn() }
  h.verify.mockResolvedValue({ error: new Error('Invalid TOTP code entered') })
  render(
    <MemoryRouter initialEntries={['/admin']}>
      <Routes>
        <Route path="/admin" element={<ProtectedRoute>secret console</ProtectedRoute>} />
        <Route path="/admin/login" element={<AdminLogin />} />
      </Routes>
    </MemoryRouter>,
  )
  fireEvent.change(await screen.findByLabelText(/6-digit code/), { target: { value: ' 123456 ' } })
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Invalid TOTP code')
  await waitFor(() => expect(h.verify).toHaveBeenCalledWith({ factorId: 'f1', code: '123456' }))
  expect(screen.queryByText('secret console')).not.toBeInTheDocument()
  expect(h.auth.signOut).not.toHaveBeenCalled()
})

it('accepts a code from a backup authenticator', async () => {
  h.auth = { session: {}, loading: false, configured: true, isAdmin: false, mfaRequired: true, signOut: vi.fn() }
  h.totp = [{ id: 'f1' }, { id: 'f2' }]
  h.verify.mockReset().mockImplementation(async ({ factorId }) => ({ error: factorId === 'f2' ? null : Object.assign(new Error('Invalid TOTP code entered'), { code: 'mfa_verification_failed' }) }))
  render(<MemoryRouter initialEntries={['/admin/login']}><AdminLogin /></MemoryRouter>)
  fireEvent.change(await screen.findByLabelText(/6-digit code/), { target: { value: '123456' } })
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
  await waitFor(() => expect(h.verify).toHaveBeenCalledWith({ factorId: 'f2', code: '123456' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled())
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})
