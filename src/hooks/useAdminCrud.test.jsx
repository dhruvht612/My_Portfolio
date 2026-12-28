import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import ToastHost from '../components/admin/ToastHost'
import { useAdminCrud } from './useAdminCrud'
import { ToastProvider } from './useToast'

const q = vi.hoisted(() => ({ listTable: vi.fn(), insertRow: vi.fn(), deleteRow: vi.fn(), updateRow: vi.fn() }))
vi.mock('../lib/supabase', () => ({ isSupabaseConfigured: true, supabase: {} }))
vi.mock('../lib/admin/queries', () => q)

const group = { id: 'g1', group_name: 'Languages' }
const skill = { id: 's1', skill_group_id: 'g1' }

function Page() {
  const { rows, remove } = useAdminCrud('skill_groups')
  return <button onClick={() => remove('g1', [{ table: 'skills', row: skill }])}>rows: {rows.length}</button>
}
const show = () => render(<ToastProvider><Page /><ToastHost /></ToastProvider>)

beforeEach(() => {
  for (const f of Object.values(q)) f.mockReset().mockResolvedValue(null)
})

it('Undo puts back the deleted row, then the children deleted with it', async () => {
  q.listTable.mockResolvedValue([group])
  show()
  fireEvent.click(await screen.findByText('rows: 1'))
  fireEvent.click(await screen.findByRole('button', { name: 'Undo' }))
  expect(await screen.findByText('Restored')).toBeInTheDocument()
  expect(q.deleteRow).toHaveBeenCalledWith('skill_groups', 'g1')
  expect(q.insertRow.mock.calls).toEqual([['skill_groups', group], ['skills', skill]])
})

it('a failed load shows one error and does not refetch in a loop', async () => {
  q.listTable.mockRejectedValue(new Error('table missing'))
  show()
  await waitFor(() => expect(screen.getByText('table missing')).toBeInTheDocument())
  await act(() => new Promise((r) => setTimeout(r, 200)))
  expect(q.listTable).toHaveBeenCalledTimes(1)
})
