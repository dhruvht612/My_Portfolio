import { preferLite } from './kageCity'

const store = (v = null) => ({ getItem: () => v })
const mm = (matches = []) => (q) => matches.includes(q)
const desktop = { search: '', mm: mm(), nav: { deviceMemory: 8 }, store: store() }

describe('preferLite', () => {
  it('keeps the full city on a capable desktop', () => {
    expect(preferLite(desktop)).toBe(false)
  })

  it('goes lite on touch, reduced motion, Save-Data and low memory', () => {
    expect(preferLite({ ...desktop, mm: mm(['(hover: none)']) })).toBe(true)
    expect(preferLite({ ...desktop, mm: mm(['(prefers-reduced-motion: reduce)']) })).toBe(true)
    expect(preferLite({ ...desktop, nav: { deviceMemory: 8, connection: { saveData: true } } })).toBe(true)
    expect(preferLite({ ...desktop, nav: { deviceMemory: 4 } })).toBe(true)
  })

  it('honours the opt-in, remembered or by URL, and ?gl=lite', () => {
    const phone = { ...desktop, mm: mm(['(hover: none)']) }
    expect(preferLite({ ...phone, store: store('1') })).toBe(false)
    expect(preferLite({ ...phone, search: '?gl=1' })).toBe(false)
    expect(preferLite({ ...desktop, search: '?gl=lite' })).toBe(true)
    expect(preferLite({ ...phone, store: { getItem: () => { throw new Error('blocked') } } })).toBe(true)
  })
})
