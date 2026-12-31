import { describe, expect, it } from 'vitest'
import { byDate, find, isPdf, linkOf, originalOf, previewPath, sniff, statusOf } from './certData'
import { certifications } from '../data/certifications'

const all = certifications.map((c, i) => ({ ...c, id: `c${i}` }))
describe('certificates', () => {
  it('keeps every record in every order', () => {
    for (const sort of ['newest', 'oldest', 'title']) expect(new Set(find(all, { sort }).map((c) => c.id)).size).toBe(27)
    expect(find(all)[0].issued).toBe('Mar 2026')
    expect(find(all, { sort: 'oldest' })[0].issued).toBe('Jun 2025')
    expect(byDate(find(all)).flatMap((g) => g.rows)).toHaveLength(27)
    expect(byDate(find(all)).map((g) => g.label)).toEqual([...new Set(find(all).map((c) => c.issued))])
  })
  it('filters', () => {
    expect(find(all, { issuer: 'HackerRank' })).toHaveLength(2)
    expect(find(all, { category: 'Cloud', query: 'aws' })).toHaveLength(1)
    expect(find(all, { show: 'nofile' })).toHaveLength(27)
    const open = { id: 'x', title: 'Open', issued: '', tags: [] }
    expect(statusOf(open)).toBe('In progress')
    expect(find([...all, open], { show: 'progress' })).toEqual([open])
    expect(find([...all, open])[0]).toBe(open)
  })
  it('knows files by their contents and pairs a preview with its original', () => {
    expect(sniff(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg')
    expect(sniff(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe('image/png')
    expect(sniff(new TextEncoder().encode('%PDF-1.7'))).toBe('application/pdf')
    expect(sniff(new TextEncoder().encode('<html>'))).toBe(null)
    expect(originalOf(previewPath('/c/1/a.pdf'))).toBe('/c/1/a.pdf')
    expect(isPdf(originalOf(previewPath('/c/1/a.pdf')))).toBe(true)
    expect(originalOf('https://x.example/badge.png')).toBe('https://x.example/badge.png')
  })
  it('links only web addresses', () => {
    expect([linkOf('#'), linkOf('javascript:alert(1)'), linkOf(null), linkOf('https://a.example')]).toEqual(['', '', '', 'https://a.example'])
  })
})
