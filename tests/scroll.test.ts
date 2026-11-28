import { describe, expect, it } from 'vitest'
import { scrollPercent } from '~/utils/scroll'

describe('scroll percent', () => {
  it('measures the position against the scrollable distance', () => {
    // 3000px page in a 1000px viewport: 2000px to scroll.
    expect(scrollPercent(0, 3000, 1000)).toBe(0)
    expect(scrollPercent(500, 3000, 1000)).toBe(25)
    expect(scrollPercent(1333, 3000, 1000)).toBe(67)
    expect(scrollPercent(2000, 3000, 1000)).toBe(100)
  })

  it('stays within 0–100 when the browser over-scrolls', () => {
    expect(scrollPercent(-40, 3000, 1000)).toBe(0)
    expect(scrollPercent(2100, 3000, 1000)).toBe(100)
  })

  it('reads 0 on a page that does not scroll', () => {
    expect(scrollPercent(0, 800, 1000)).toBe(0)
    expect(scrollPercent(0, 1000, 1000)).toBe(0)
  })
})
