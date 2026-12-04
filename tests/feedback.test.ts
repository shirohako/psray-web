import { describe, expect, it } from 'vitest'
import {
  collectFeedbackContext,
  feedbackExcerpt,
  feedbackRouteQuery,
  feedbackUploadDrafts,
  feedbackUploadIds,
  feedbackUploadsBusy,
  type FeedbackUpload,
  forgetGuestFeedback,
  guestFeedbackToken,
  imageFieldErrors,
  linkifyText,
  parseFeedbackQuery,
  readGuestFeedback,
  rejectFeedbackUploads,
  rememberGuestFeedback,
  restoreFeedbackUploads,
  sanitizePageUrl,
} from '~/utils/feedback'

function upload(key: number, fields: Partial<FeedbackUpload> = {}): FeedbackUpload {
  return { key, name: `shot-${key}.png`, size: 1000 * key, preview: `blob:${key}`, status: 'done', progress: 1, error: null, id: `media-${key}`, url: `https://api.psray.net/media/${key}.webp`, ...fields }
}

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value) },
  }
}

describe('Feedback list query', () => {
  it('reads known filters and ignores the rest', () => {
    expect(parseFeedbackQuery({ type: 'bug', status: 'done', mine: '1', page: '3' }))
      .toEqual({ type: 'bug', status: 'done', mine: true, page: 3 })
    expect(parseFeedbackQuery({ type: 'praise', status: ['nope'], mine: 'yes', page: '-2' }))
      .toEqual({ type: null, status: null, mine: false, page: 1 })
  })

  it('round-trips and leaves defaults out of the URL', () => {
    const state = { type: 'suggestion', status: null, mine: true, page: 2 } as const
    expect(feedbackRouteQuery(state)).toEqual({ mine: '1', type: 'suggestion', page: '2' })
    expect(parseFeedbackQuery(feedbackRouteQuery(state))).toEqual(state)
    expect(feedbackRouteQuery({ type: null, status: null, mine: false, page: 1 })).toEqual({})
  })
})

describe('Feedback text', () => {
  it('turns http(s) URLs into links and keeps the rest as text', () => {
    expect(linkifyText('See https://psray.net/trophies/12 please')).toEqual([
      { type: 'text', value: 'See ' },
      { type: 'link', value: 'https://psray.net/trophies/12' },
      { type: 'text', value: ' please' },
    ])
  })

  it('leaves sentence punctuation and CJK prose out of the link', () => {
    expect(linkifyText('看这里https://example.com/a。谢谢')).toEqual([
      { type: 'text', value: '看这里' },
      { type: 'link', value: 'https://example.com/a' },
      { type: 'text', value: '。谢谢' },
    ])
    expect(linkifyText('(see https://example.com/x).')[1]).toEqual({ type: 'link', value: 'https://example.com/x' })
    expect(linkifyText('https://en.wikipedia.org/wiki/Foo_(bar)')[0]!.value).toBe('https://en.wikipedia.org/wiki/Foo_(bar)')
  })

  it('never links other schemes', () => {
    expect(linkifyText('javascript:alert(1) ftp://x.y')).toEqual([{ type: 'text', value: 'javascript:alert(1) ftp://x.y' }])
    expect(linkifyText('https://')).toEqual([{ type: 'text', value: 'https://' }])
  })

  it('makes one-line excerpts', () => {
    expect(feedbackExcerpt('  line one\n\nline two  ')).toBe('line one line two')
    expect(feedbackExcerpt('x'.repeat(100), 10)).toBe(`${'x'.repeat(10)}…`)
  })

  it('picks the screenshot errors out of the field errors, by index sent, the list itself under -1', () => {
    expect(imageFieldErrors({ 'content': 'Too short', 'images.0': 'Not found', 'images.2': 'Used elsewhere', 'images': 'Too many' }))
      .toEqual({ 0: 'Not found', 2: 'Used elsewhere', [-1]: 'Too many' })
    expect(imageFieldErrors({ content: 'Too short' })).toEqual({})
  })
})

describe('Feedback screenshots', () => {
  it('sends the ids of the uploaded ones, in order, and waits while any is going up', () => {
    const uploads = [upload(1), upload(2, { status: 'uploading', id: null }), upload(3, { status: 'failed', id: null }), upload(4)]
    expect(feedbackUploadIds(uploads)).toEqual(['media-1', 'media-4'])
    expect(feedbackUploadsBusy(uploads)).toBe(true)
    expect(feedbackUploadsBusy([upload(1), upload(3, { status: 'failed', id: null })])).toBe(false)
  })

  it('marks the ones the API refused, counting only what was sent', () => {
    const uploads = [upload(1), upload(2, { status: 'failed', id: null }), upload(3)]
    expect(rejectFeedbackUploads(uploads, { 1: 'Not found', [-1]: 'Too many' })).toBe('Too many')
    expect(uploads.map(entry => [entry.status, entry.error])).toEqual([['done', null], ['failed', null], ['failed', 'Not found']])
    expect(uploads[2]!.id).toBeNull()
  })

  it('keeps uploaded ones in the draft and brings them back, dropping anything malformed', () => {
    const drafts = feedbackUploadDrafts([upload(1), upload(2, { status: 'uploading', id: null, url: null })])
    expect(drafts).toEqual([{ id: 'media-1', url: 'https://api.psray.net/media/1.webp', name: 'shot-1.png', size: 1000 }])

    let key = 10
    const restored = restoreFeedbackUploads([...drafts, { id: 'x', url: 'javascript:alert(1)', name: 'bad', size: 1 }, 'junk'], () => key++)
    expect(restored).toEqual([{ key: 10, name: 'shot-1.png', size: 1000, preview: 'https://api.psray.net/media/1.webp', status: 'done', progress: 1, error: null, id: 'media-1', url: 'https://api.psray.net/media/1.webp' }])
    expect(restoreFeedbackUploads('nope', () => key++)).toEqual([])
  })
})

describe('Feedback page context', () => {
  it('drops credential-like parameters and the fragment from the page URL', () => {
    expect(sanitizePageUrl('https://psray.net/unsubscribe?token=abc&lang=ja#top')).toBe('https://psray.net/unsubscribe?lang=ja')
    expect(sanitizePageUrl('https://psray.net/auth/register?code=123456&step=2')).toBe('https://psray.net/auth/register?step=2')
    expect(sanitizePageUrl('javascript:alert(1)')).toBeUndefined()
  })

  it('describes the screen, viewport and locale', () => {
    const context = collectFeedbackContext({
      location: { href: 'https://psray.net/games?page=2' },
      screen: { width: 390, height: 844 },
      innerWidth: 390,
      innerHeight: 664,
      devicePixelRatio: 3,
    }, 'zh-Hans')
    expect(context).toMatchObject({
      page_url: 'https://psray.net/games?page=2',
      screen: '390x844@3',
      viewport: '390x664',
      locale: 'zh-Hans',
    })
  })
})

describe('A guest\'s remembered feedback', () => {
  const entry = (id: number) => ({ id, token: `token-${id}`, excerpt: `Item ${id}`, created_at: '2026-10-15T08:00:00+00:00' })

  it('remembers newest first without duplicates, and forgets', () => {
    const storage = memoryStorage()
    rememberGuestFeedback(storage, entry(1))
    rememberGuestFeedback(storage, entry(2))
    rememberGuestFeedback(storage, entry(1))
    expect(readGuestFeedback(storage).map(item => item.id)).toEqual([1, 2])
    expect(guestFeedbackToken(storage, 2)).toBe('token-2')

    forgetGuestFeedback(storage, 1)
    expect(readGuestFeedback(storage).map(item => item.id)).toEqual([2])
    expect(guestFeedbackToken(storage, 1)).toBeNull()
  })

  it('survives corrupt or missing storage', () => {
    expect(readGuestFeedback(memoryStorage({ 'psray:feedback:guest': '{oops' }))).toEqual([])
    expect(readGuestFeedback(memoryStorage({ 'psray:feedback:guest': '[{"id":"x"}]' }))).toEqual([])
    expect(readGuestFeedback(undefined)).toEqual([])
    expect(() => rememberGuestFeedback(undefined, entry(1))).not.toThrow()
  })
})
