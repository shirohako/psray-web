import type { FeedbackContext, FeedbackStatus, FeedbackType, FeedbackVisibility } from '~/types/feedback'
import { API_IMAGE_TYPES, type UploadImageRule } from '~/utils/media'

/** The request header that carries a guest author's credential. */
export const FEEDBACK_TOKEN_HEADER = 'X-Feedback-Token'

// Limits mirrored from the API (FeedbackService / FeedbackController).
export const FEEDBACK_CONTENT_MIN = 5
export const FEEDBACK_CONTENT_MAX = 5000
export const FEEDBACK_MAX_IMAGES = 4
export const FEEDBACK_GUEST_NAME_MAX = 32

export const FEEDBACK_TYPES: readonly FeedbackType[] = ['bug', 'suggestion', 'other']
export const FEEDBACK_STATUSES: readonly FeedbackStatus[] = ['open', 'in_progress', 'done', 'declined']

/** Badge colours: types by kind, statuses by how much attention they still need. */
export const FEEDBACK_TYPE_TONE: Record<FeedbackType, string> = {
  bug: 'bg-rose-50 text-rose-700 ring-rose-200',
  suggestion: 'bg-violet-50 text-violet-700 ring-violet-200',
  other: 'bg-slate-100 text-slate-600 ring-slate-200',
}
export const FEEDBACK_STATUS_TONE: Record<FeedbackStatus, string> = {
  open: 'bg-amber-50 text-amber-700 ring-amber-200',
  in_progress: 'bg-sky-50 text-sky-700 ring-sky-200',
  done: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  declined: 'bg-slate-100 text-slate-500 ring-slate-200',
}
export const FEEDBACK_VISIBILITY_TONE: Record<Exclude<FeedbackVisibility, 'public'>, string> = {
  pending: 'bg-amber-50 text-amber-700 ring-amber-200',
  hidden: 'bg-slate-800 text-white ring-slate-800',
}

// ── List page state ──────────────────────────────────────────────────────────

export interface FeedbackListState {
  type: FeedbackType | null
  status: FeedbackStatus | null
  mine: boolean
  page: number
}

type RouteQueryValue = string | null | (string | null)[] | undefined

const first = (value: RouteQueryValue) =>
  (Array.isArray(value) ? value : [value]).find((item): item is string => typeof item === 'string') ?? ''

const oneOf = <T extends string>(values: readonly T[], value: string): T | null =>
  (values as readonly string[]).includes(value) ? value as T : null

/** Read the list state from the route query, ignoring anything unrecognised. */
export function parseFeedbackQuery(query: Record<string, RouteQueryValue>): FeedbackListState {
  const page = Number.parseInt(first(query.page), 10)
  return {
    type: oneOf(FEEDBACK_TYPES, first(query.type)),
    status: oneOf(FEEDBACK_STATUSES, first(query.status)),
    mine: first(query.mine) === '1',
    page: Number.isFinite(page) && page > 1 ? page : 1,
  }
}

/** Inverse of `parseFeedbackQuery`; defaults are left out to keep URLs short. */
export function feedbackRouteQuery(state: FeedbackListState): Record<string, string> {
  const query: Record<string, string> = {}
  if (state.mine) query.mine = '1'
  if (state.type) query.type = state.type
  if (state.status) query.status = state.status
  if (state.page > 1) query.page = String(state.page)
  return query
}

// ── Text ─────────────────────────────────────────────────────────────────────

export type FeedbackTextSegment = { type: 'text', value: string } | { type: 'link', value: string }

// Only URL characters (RFC 3986), so a link ends where CJK prose resumes without a space.
const URL_PATTERN = /https?:\/\/[\w\-.~:/?#[\]@!$&'()*+,;=%]+/g
const TRAILING = /[.,;:!?'"\]}>]/

/** Sentence punctuation after a URL belongs to the sentence; a `)` stays when it closes one inside the URL. */
function trimUrl(url: string): string {
  let end = url.length
  while (end > 0) {
    const char = url[end - 1]!
    if (char === ')') {
      const head = url.slice(0, end)
      if (head.split('(').length >= head.split(')').length) break
    }
    else if (!TRAILING.test(char)) {
      break
    }
    end--
  }
  return url.slice(0, end)
}

/** Plain text split into text and http(s) link segments, for rendering without v-html. */
export function linkifyText(text: string): FeedbackTextSegment[] {
  const segments: FeedbackTextSegment[] = []
  let last = 0
  for (const match of text.matchAll(URL_PATTERN)) {
    const url = trimUrl(match[0])
    if (!/^https?:\/\/[^/?#]+/.test(url)) continue
    const start = match.index
    if (start > last) segments.push({ type: 'text', value: text.slice(last, start) })
    segments.push({ type: 'link', value: url })
    last = start + url.length
  }
  if (last < text.length) segments.push({ type: 'text', value: text.slice(last) })
  return segments
}

/** One line of the text, for lists and the guest's local history. */
export function feedbackExcerpt(content: string, maxLength = 80): string {
  const plain = content.replace(/\s+/g, ' ').trim()
  return plain.length > maxLength ? `${plain.slice(0, maxLength).trimEnd()}…` : plain
}

/**
 * Feedback screenshots: what the API takes (psray-api `MediaPurpose::Feedback`,
 * docs/media.md "用途"; change them together). Like game screenshots, a picture
 * over the limit or longer than 2560 px is scaled down in the browser first, so
 * a 4K PNG still goes up.
 */
export const FEEDBACK_IMAGE_RULE: UploadImageRule = {
  maxBytes: 8 * 1024 * 1024,
  maxSide: 2560,
  minSize: [32, 32],
  types: API_IMAGE_TYPES,
}

/** Picked files above this are refused before they are decoded (only guards the browser's memory). */
export const FEEDBACK_IMAGE_SOURCE_MAX_BYTES = 80 * 1024 * 1024

/**
 * The messages the API gave for the screenshots, by their index in the
 * `images` that were sent (`images.<index>`, or `images` for the list itself
 * under `-1`).
 */
export function imageFieldErrors(fieldErrors: Record<string, string>): Record<number, string> {
  return Object.fromEntries(
    Object.entries(fieldErrors)
      .filter(([key]) => key === 'images' || key.startsWith('images.'))
      .map(([key, message]) => [key === 'images' ? -1 : Number(key.slice('images.'.length)), message]),
  )
}

export type FeedbackUploadStatus = 'waiting' | 'preparing' | 'uploading' | 'processing' | 'done' | 'failed'

/**
 * One screenshot in a feedback form, from the moment it's picked until the
 * form is sent. Uploading starts right away (`POST /media`); the form sends
 * the `id`s of the ones that are done.
 */
export interface FeedbackUpload {
  key: number
  name: string
  /** Bytes of the picked file. */
  size: number
  /** What the row shows: a local object URL, or `url` once restored from a draft. */
  preview: string
  status: FeedbackUploadStatus
  /** Share of the file sent, 0–1, while uploading. */
  progress: number
  error: string | null
  /** The uploaded picture, once done. */
  id: string | null
  url: string | null
  /** Kept for retrying; absent for screenshots restored from a draft. */
  file?: File
}

/** The uploaded screenshots' ids, in order: what the form sends as `images`. */
export function feedbackUploadIds(uploads: FeedbackUpload[]): string[] {
  return uploads.flatMap(upload => upload.status === 'done' && upload.id ? [upload.id] : [])
}

/** Whether any screenshot is still on its way up. */
export function feedbackUploadsBusy(uploads: FeedbackUpload[]): boolean {
  return uploads.some(upload => upload.status !== 'done' && upload.status !== 'failed')
}

/**
 * After the API turned the sent screenshots down: marks each refused one
 * failed with the API's message (they can be retried when the file is still
 * at hand) and returns the message about the list as a whole, if any.
 * `errors` is {@link imageFieldErrors} of the response; indexes count the
 * uploads that were sent, i.e. the done ones in order.
 */
export function rejectFeedbackUploads(uploads: FeedbackUpload[], errors: Record<number, string>): string {
  uploads.filter(upload => upload.status === 'done' && upload.id).forEach((upload, index) => {
    const message = errors[index]
    if (message) Object.assign(upload, { status: 'failed', error: message, id: null, url: null })
  })
  return errors[-1] ?? ''
}

/** A done screenshot as kept in a form draft, so it survives a reload (the API keeps it unattached for 7 days). */
export interface FeedbackUploadDraft {
  id: string
  url: string
  name: string
  size: number
}

export function feedbackUploadDrafts(uploads: FeedbackUpload[]): FeedbackUploadDraft[] {
  return uploads.flatMap(upload => upload.status === 'done' && upload.id && upload.url
    ? [{ id: upload.id, url: upload.url, name: upload.name, size: upload.size }]
    : [])
}

/** Screenshots back from a draft: well-formed entries only, at most {@link FEEDBACK_MAX_IMAGES}. */
export function restoreFeedbackUploads(value: unknown, nextKey: () => number): FeedbackUpload[] {
  if (!Array.isArray(value)) return []
  return value
    .filter((entry): entry is FeedbackUploadDraft => !!entry && typeof entry === 'object'
      && typeof entry.id === 'string' && typeof entry.url === 'string' && /^https?:\/\//.test(entry.url)
      && typeof entry.name === 'string' && typeof entry.size === 'number')
    .slice(0, FEEDBACK_MAX_IMAGES)
    .map(entry => ({
      key: nextKey(),
      name: entry.name,
      size: entry.size,
      preview: entry.url,
      status: 'done',
      progress: 1,
      error: null,
      id: entry.id,
      url: entry.url,
    }))
}

let uploadKey = 0
/** A key for a new {@link FeedbackUpload}, unique in this page. */
export function nextFeedbackUploadKey(): number {
  return ++uploadKey
}

// ── Page context ─────────────────────────────────────────────────────────────

// Query parameters that can carry credentials (unsubscribe links, codes…).
const SENSITIVE_PARAM = /token|code|key|secret|pass|sig|auth/i

/** The page URL to report: no fragment, and no parameter that might be a credential. */
export function sanitizePageUrl(href: string): string | undefined {
  try {
    const url = new URL(href)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined
    for (const key of [...url.searchParams.keys()]) {
      if (SENSITIVE_PARAM.test(key)) url.searchParams.delete(key)
    }
    url.hash = ''
    return url.toString().slice(0, 2048)
  }
  catch {
    return undefined
  }
}

type ContextWindow = Pick<Window, 'innerWidth' | 'innerHeight' | 'devicePixelRatio'> & {
  location: Pick<Location, 'href'>
  screen: Pick<Screen, 'width' | 'height'>
}

/** What the reader was looking at, to help staff reproduce a bug. Sent with the feedback; staff-only. */
export function collectFeedbackContext(win: ContextWindow, locale: string): FeedbackContext {
  let timezone: string | undefined
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || undefined
  }
  catch {
    timezone = undefined
  }
  const ratio = Math.round((win.devicePixelRatio || 1) * 100) / 100
  return {
    page_url: sanitizePageUrl(win.location.href),
    screen: `${win.screen.width}x${win.screen.height}@${ratio}`,
    viewport: `${win.innerWidth}x${win.innerHeight}`,
    locale,
    timezone,
  }
}

// ── A guest's own submissions ────────────────────────────────────────────────

/**
 * A guest's submission, remembered in this browser: the credential is the only
 * way back to a pending item, and the excerpt lets the "Mine" tab list them
 * without asking the API.
 */
export interface GuestFeedbackEntry {
  id: number
  token: string
  excerpt: string
  created_at: string
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>

const GUEST_STORE_KEY = 'psray:feedback:guest'
const GUEST_STORE_LIMIT = 50

function isGuestEntry(value: unknown): value is GuestFeedbackEntry {
  const entry = value as GuestFeedbackEntry
  return typeof entry === 'object' && entry !== null
    && Number.isSafeInteger(entry.id) && typeof entry.token === 'string'
    && typeof entry.excerpt === 'string' && typeof entry.created_at === 'string'
}

/** `localStorage`, or nothing when the browser blocks it (private modes, disabled site data). */
export function feedbackStorage(): StorageLike | undefined {
  try {
    return import.meta.client ? window.localStorage : undefined
  }
  catch {
    return undefined
  }
}

export function readGuestFeedback(storage: StorageLike | undefined): GuestFeedbackEntry[] {
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(GUEST_STORE_KEY) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter(isGuestEntry) : []
  }
  catch {
    return []
  }
}

function writeGuestFeedback(storage: StorageLike | undefined, entries: GuestFeedbackEntry[]) {
  try {
    storage?.setItem(GUEST_STORE_KEY, JSON.stringify(entries.slice(0, GUEST_STORE_LIMIT)))
  }
  catch {
    // Full or blocked storage: the guest just loses the shortcut back.
  }
}

export function rememberGuestFeedback(storage: StorageLike | undefined, entry: GuestFeedbackEntry) {
  writeGuestFeedback(storage, [entry, ...readGuestFeedback(storage).filter(item => item.id !== entry.id)])
}

export function forgetGuestFeedback(storage: StorageLike | undefined, id: number) {
  writeGuestFeedback(storage, readGuestFeedback(storage).filter(item => item.id !== id))
}

export function guestFeedbackToken(storage: StorageLike | undefined, id: number): string | null {
  return readGuestFeedback(storage).find(item => item.id === id)?.token ?? null
}
