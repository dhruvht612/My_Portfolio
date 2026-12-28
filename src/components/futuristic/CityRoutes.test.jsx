import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import App from '../../App'

const engine = vi.hoisted(() => ({ setPage: vi.fn() }))

/* The whole public site now lives under one persistent city layout. jsdom has
   no WebGL, so the engine takes its no-WebGL path: the routing, redirects and
   nav state under test are exactly what a visitor without WebGL gets. */
vi.mock('../../lib/supabaseEnv', () => ({ isSupabaseConfigured: false, loadSupabase: async () => null }))
vi.mock('./engine/kageCity', async (original) => {
  const real = await original()
  return {
    ...real,
    mountKageCity: (root) => {
      const city = real.mountKageCity(root)
      return { ...city, setPage: () => { engine.setPage(!!root.querySelector('[data-cam]')); city.setPage() } }
    },
  }
})

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = () => null
})
afterEach(() => window.history.replaceState(null, '', '/'))

const at = (path) => {
  window.history.replaceState(null, '', path)
  return render(<App />)
}

describe('city routes', () => {
  it.each([
    ['/home', '/', ''],
    ['/education', '/about', '#education'],
    ['/certifications', '/about', '#certifications'],
    ['/beyond', '/about', '#beyond'],
  ])('%s redirects to %s%s', async (from, path, hash) => {
    at(from)
    await waitFor(() => expect(window.location.pathname + window.location.hash).toBe(path + hash))
    if (hash) await waitFor(() => expect(document.querySelector(hash)).toBeInTheDocument())
  })

  it('marks exactly the current page in the nav', async () => {
    at('/projects')
    const nav = await screen.findByRole('navigation', { name: 'Primary' })
    const current = nav.querySelectorAll('[aria-current="page"]')
    expect(current).toHaveLength(1)
    expect(current[0]).toHaveTextContent('Projects')
  })

  it('hands a lazily loaded page to the engine once its markup exists', async () => {
    engine.setPage.mockClear()
    at('/')
    const nav = await screen.findByRole('navigation', { name: 'Primary' })
    fireEvent.click(within(nav).getByRole('link', { name: /contact/i }))
    expect(await screen.findByLabelText('Message', {}, { timeout: 10000 })).toBeInTheDocument()
    expect(engine.setPage).toHaveBeenLastCalledWith(true)
  })

  it('gives each subpage its own h1', async () => {
    at('/skills')
    expect(await screen.findByRole('heading', { level: 1, name: /the stack/i })).toBeInTheDocument()
  })
})
