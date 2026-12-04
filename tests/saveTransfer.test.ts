import { describe, expect, it } from 'vitest'
import {
  parseSaveTransferQuery,
  SAVE_TRANSFER_PAGE_SIZE,
  saveTransferPageOf,
  saveTransferQueryString,
} from '~/utils/saveTransfer'

describe('save transfer URL state', () => {
  it('opens on the first page of the instant tier', () => {
    expect(parseSaveTransferQuery({})).toEqual({ q: '', dir: null, tier: 'instant', sort: 'popular', page: 1 })
    expect(saveTransferQueryString(parseSaveTransferQuery({}))).toEqual({})
  })

  it('reads the page, and anything malformed as page 1', () => {
    expect(parseSaveTransferQuery({ page: '3' }).page).toBe(3)
    expect(parseSaveTransferQuery({ page: ['4', '9'] }).page).toBe(4)
    for (const page of ['0', '-2', '1.5', 'abc', '007', '99999', '']) {
      expect(parseSaveTransferQuery({ page }).page).toBe(1)
    }
  })

  it('writes the page last, and leaves page 1 out', () => {
    const state = parseSaveTransferQuery({ q: 'ff', tier: 'all', page: '2' })
    expect(saveTransferQueryString(state)).toEqual({ q: 'ff', tier: 'all', page: '2' })
    expect(Object.keys(saveTransferQueryString(state)).at(-1)).toBe('page')
    expect(saveTransferQueryString({ ...state, page: 1 })).toEqual({ q: 'ff', tier: 'all' })
  })

  it('finds the page a game is on', () => {
    expect(saveTransferPageOf(0)).toBe(1)
    expect(saveTransferPageOf(SAVE_TRANSFER_PAGE_SIZE - 1)).toBe(1)
    expect(saveTransferPageOf(SAVE_TRANSFER_PAGE_SIZE)).toBe(2)
    expect(saveTransferPageOf(-1)).toBe(1)
  })
})
