import { expect, test } from 'vitest'
import { campus, dialPercent, mapLayout, partOf, traced } from './educationScene'

const value = { progress: 37, focus: ['A', 'B'], highlights: [{ title: 'G', bullets: ['x', 'y'] }, { title: 'H', bullets: [] }] }

test('ids name the part they stand for', () => {
  expect(partOf('g10p2')).toEqual({ kind: 'p', i: 10, p: 2 })
  expect(partOf('f3')).toMatchObject({ kind: 'f', i: 3 })
  expect(partOf('root').kind).toBe('root')
})

test('the campus has one raised tile per percent and one floor per point', () => {
  const { towers, tiles, blocks } = campus(value)
  expect(tiles.filter((t) => t.on)).toHaveLength(37)
  expect(towers.map((t) => t.id)).toEqual(['g0', 'g0p0', 'g0p1', 'g1'])
  expect(blocks).toHaveLength(2)
  expect(campus({ progress: '', focus: [], highlights: [] }).tiles.some((t) => t.on)).toBe(false)
})

test('the dial reads clockwise from the top and stops at both ends', () => {
  expect(dialPercent(1, 0, 20)).toBe(25)
  expect(dialPercent(0, 1, 40)).toBe(50)
  expect(dialPercent(0.1, -1, 98)).toBe(100)
  expect(dialPercent(-0.1, -1, 3)).toBe(0)
})

test('a branch is the part, its parent and its children, not its neighbours', () => {
  expect(traced('g1', 'g1p0')).toBe(true)
  expect(traced('g1p1', 'g1p0')).toBe(false)
  expect(traced('g10p0', 'g1')).toBe(false)
  expect(traced('f0', 'g1')).toBe(false)
})

test('every part of the map is placed inside it, wide or narrow', () => {
  for (const width of [1000, 320]) {
    const { nodes, links, height } = mapLayout(value, width)
    expect(nodes).toHaveLength(7)
    expect(links).toHaveLength(6)
    expect(nodes.every((n) => n.y > 0 && n.y < height && n.x + n.w <= width + 0.01)).toBe(true)
  }
})
