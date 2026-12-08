import { describe, expect, it } from 'vitest'
import { flagLevel, formatPoints, isPsnid, parsePlayCheckQuery, PLAY_CHECK_NOTICE_DAYS, playCheckNoticeStamp, playCheckNoticeValid, sharePercent } from '~/utils/playCheck'

describe('parsePlayCheckQuery', () => {
  it('reads the player and the trophy set', () => {
    expect(parsePlayCheckQuery({ psnid: 'Veffe_XD', set: '5638' })).toEqual({ psnid: 'Veffe_XD', set: 5638, saveImport: false })
  })

  it('trims the PSN ID and takes the first of repeated values', () => {
    expect(parsePlayCheckQuery({ psnid: [' player-1 ', 'other'], set: ['12', '13'] })).toEqual({ psnid: 'player-1', set: 12, saveImport: false })
  })

  it('drops a malformed PSN ID, and the set with it', () => {
    expect(parsePlayCheckQuery({ psnid: 'a b', set: '5638' })).toEqual({ psnid: '', set: null, saveImport: false })
    expect(parsePlayCheckQuery({ psnid: 'ab', set: '5638' })).toEqual({ psnid: '', set: null, saveImport: false })
    expect(parsePlayCheckQuery({ psnid: 'x'.repeat(17) })).toEqual({ psnid: '', set: null, saveImport: false })
  })

  it('drops a set that is not a positive integer', () => {
    for (const set of ['0', '-1', '1.5', 'NPWR12518_00', '']) {
      expect(parsePlayCheckQuery({ psnid: 'player', set }).set).toBeNull()
    }
    expect(parsePlayCheckQuery({ psnid: 'player' }).set).toBeNull()
  })

  it('scores a game that carries over saves only with save_import=1 and a set', () => {
    expect(parsePlayCheckQuery({ psnid: 'player', set: '12266', save_import: '1' }).saveImport).toBe(true)
    expect(parsePlayCheckQuery({ psnid: 'player', set: '12266', save_import: 'yes' }).saveImport).toBe(false)
    expect(parsePlayCheckQuery({ psnid: 'player', save_import: '1' }).saveImport).toBe(false)
  })
})

describe('isPsnid', () => {
  it('accepts 3–16 letters, digits, - and _', () => {
    expect(isPsnid('abc')).toBe(true)
    expect(isPsnid(' A-b_9 ')).toBe(true)
    expect(isPsnid('ab')).toBe(false)
    expect(isPsnid('名前です')).toBe(false)
  })
})

describe('sharePercent', () => {
  it('drops trailing zeros', () => {
    expect(sharePercent(0.99)).toBe('99%')
    expect(sharePercent(0.9997)).toBe('99.97%')
    expect(sharePercent(0.5)).toBe('50%')
  })

  it('rounds down, so a near-certain share never reads as 100%', () => {
    expect(sharePercent(0.99996)).toBe('99.99%')
    expect(sharePercent(1)).toBe('100%')
  })
})

describe('formatPoints', () => {
  it('keeps one decimal', () => {
    expect(formatPoints(3.52)).toBe('3.5')
    expect(formatPoints(5)).toBe('5.0')
    expect(formatPoints(0)).toBe('0.0')
  })
})

describe('flagLevel', () => {
  it('splits flagged trophies at the strong-evidence weight', () => {
    expect(flagLevel(null)).toBe('none')
    expect(flagLevel(1.5)).toBe('weak')
    expect(flagLevel(3)).toBe('strong')
    expect(flagLevel(5)).toBe('strong')
  })
})

describe('playCheckNoticeValid', () => {
  const day = 86_400_000
  const now = Date.UTC(2026, 11, 8)

  it('keeps an accepted notice for 15 days, then asks again', () => {
    expect(PLAY_CHECK_NOTICE_DAYS).toBe(15)
    const accepted = playCheckNoticeStamp(now)
    expect(playCheckNoticeValid(accepted, now)).toBe(true)
    expect(playCheckNoticeValid(accepted, now + 15 * day - 1)).toBe(true)
    expect(playCheckNoticeValid(accepted, now + 15 * day)).toBe(false)
  })

  it('asks again for nothing stored, the old forever value, another version or a time ahead', () => {
    expect(playCheckNoticeValid(null, now)).toBe(false)
    expect(playCheckNoticeValid('1', now)).toBe(false)
    expect(playCheckNoticeValid(`0:${now}`, now)).toBe(false)
    expect(playCheckNoticeValid(playCheckNoticeStamp(now + day), now)).toBe(false)
  })
})
