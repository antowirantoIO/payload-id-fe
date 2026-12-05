import { describe, expect, it } from 'vitest'
import { paginationItems } from './pagination-items'

describe('paginationItems', () => {
  it('shows all pages for a short result set', () => {
    expect(paginationItems(0, 0)).toEqual([])
    expect(paginationItems(0, 4)).toEqual([0, 1, 2, 3])
  })

  it('keeps the current page and edges visible in long lists', () => {
    expect(paginationItems(0, 100)).toEqual([0, 1, 2, 3, 'gap-3', 99])
    expect(paginationItems(50, 100)).toEqual([0, 'gap-0', 49, 50, 51, 52, 'gap-52', 99])
    expect(paginationItems(99, 100)).toEqual([0, 'gap-0', 96, 97, 98, 99])
  })
})
