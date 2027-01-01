import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, it, vi } from 'vitest'
import Account from './Account'

const h = vi.hoisted(() => ({ auth: {}, toast: vi.fn() }))
vi.mock('../../lib/supabase', () => ({ supabase: { auth: h.auth } }))
vi.mock('../store', () => ({ useStore: () => ({ db: { profile: {} }, toast: h.toast }) }))
vi.mock('./useLook', () => ({ useLook: () => ({ prefs: {} }) }))

const ok = (data = {}) => vi.fn(async () => ({ data, error: null }))
const no = (code) => vi.fn(async () => ({ data: null, error: Object.assign(new Error(code), { code }) }))
const user = { email: 'now@example.com', new_email: 'next@example.com', user_metadata: { full_name: 'Sam Lee' }, created_at: '2026-01-01T00:00:00Z' }
const show = () => render(<MemoryRouter initialEntries={['/admin/account']}><Account /></MemoryRouter>)
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } })

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn()
  Object.assign(h.auth, {
    getUser: ok({ user }), getClaims: ok({ claims: { aal: 'aal1', amr: [{ method: 'password', timestamp: 1_770_000_000 }] } }),
    updateUser: ok(), resend: ok(), signOut: ok(), refreshSession: ok(), mfa: { listFactors: ok({ all: [], totp: [] }) },
  })
})

it('says two-factor is off unless the sign-in service lists an authenticator', async () => {
  show()
  expect(await screen.findByText('Not enabled')).toBeInTheDocument()
})

it('asks for the resend with the address the account has now', async () => {
  show()
  fireEvent.click(await screen.findByRole('button', { name: 'Send again' }))
  await waitFor(() => expect(h.auth.resend).toHaveBeenCalledWith({ type: 'email_change', email: 'now@example.com' }))
})

it('sends the current password, and logs other browsers out after the change', async () => {
  show()
  fireEvent.click(await screen.findByRole('button', { name: 'Change password' }))
  type('Current password', 'the old one'); type('New password', 'copper lantern river'); type('New password again', 'copper lantern river')
  fireEvent.click(screen.getByRole('button', { name: 'Change password' }))
  expect(await screen.findByText(/Your other browsers are logged out/)).toBeInTheDocument()
  expect(h.auth.updateUser).toHaveBeenCalledWith({ password: 'copper lantern river', current_password: 'the old one' })
  expect(h.auth.signOut).toHaveBeenCalledWith({ scope: 'others' })
})

it('opens the password form without the old password after a reset link', async () => {
  h.auth.getClaims = ok({ claims: { aal: 'aal1', amr: [{ method: 'otp', timestamp: 1_770_000_000 }] } })
  show()
  expect(await screen.findByLabelText('New password')).toBeInTheDocument()
  expect(screen.queryByLabelText('Current password')).not.toBeInTheDocument()
})

it('offers a way back when the session has ended', async () => {
  h.auth.getUser = no('session_not_found')
  show()
  fireEvent.click(await screen.findByRole('button', { name: 'Sign in' }))
  expect(h.auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
})
