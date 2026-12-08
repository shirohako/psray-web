import { ArrowDownUp, CircleCheck, CircleHelp, ListOrdered, Sparkles, Timer, type IconNode } from 'lucide'
import type { LocationQuery } from 'vue-router'
import type { PlayCheckDimension, PlayCheckVerdict } from '~/services/playCheck'

/**
 * Framework-free helpers for the play check tool (`/tools/play-check`).
 * Messages live under `playCheck.*`.
 */

/** Platinum holders a trophy set needs before it gets a model (API `play_check.min_platinum`). */
export const PLAY_CHECK_MIN_PLATINUM = 2000

/**
 * localStorage key for the notice before a check, and its version: the key
 * holds `version:acceptedAtMs` (`playCheckNoticeStamp`). Change the version
 * when the notice changes enough to be accepted again.
 */
export const PLAY_CHECK_NOTICE_KEY = 'psray:play-check-notice'
export const PLAY_CHECK_NOTICE_VERSION = '1'

/** An accepted notice is not asked again for this many days (fixed; there is no "don't ask again"). */
export const PLAY_CHECK_NOTICE_DAYS = 15

/** What to store when the notice is accepted at `now` (ms). */
export const playCheckNoticeStamp = (now: number) => `${PLAY_CHECK_NOTICE_VERSION}:${now}`

/**
 * Whether a stored value still counts as accepted at `now`: this version,
 * accepted less than `PLAY_CHECK_NOTICE_DAYS` ago. The old bare `'1'` (kept
 * forever before) and a time in the future don't count.
 */
export function playCheckNoticeValid(stored: string | null, now: number): boolean {
  const match = stored?.match(/^(.+):(\d+)$/)
  if (!match || match[1] !== PLAY_CHECK_NOTICE_VERSION) return false
  const age = now - Number(match[2])
  return age >= 0 && age < PLAY_CHECK_NOTICE_DAYS * 86_400_000
}

/**
 * How long the "How it works" fold takes to open or close: `duration-300` in
 * `ToolsPlayCheckHow`. The page waits this long after closing it before
 * scrolling to a check's answer, so it scrolls to where the answer settles.
 */
export const PLAY_CHECK_HOW_FOLD_MS = 300

/** The three kinds of evidence, in display order. */
export const PLAY_CHECK_DIMENSIONS: readonly PlayCheckDimension[] = ['position', 'order', 'time']

/** Icon for each kind of evidence. */
export const PLAY_CHECK_DIMENSION_ICONS: Record<PlayCheckDimension, IconNode> = {
  position: ListOrdered,
  order: ArrowDownUp,
  time: Timer,
}

/** Patterns in a model, all dimensions together. */
export const playCheckRuleTotal = (counts: Record<PlayCheckDimension, number>) =>
  PLAY_CHECK_DIMENSIONS.reduce((sum, key) => sum + counts[key], 0)

/**
 * Shares of the reference score distribution the result shows (the API sends
 * a few more); 1 is the highest reference total.
 */
export const PLAY_CHECK_SCORE_SHARES: readonly number[] = [0.5, 0.75, 0.9, 0.95, 0.99, 0.999, 1]

/** The verdicts, mildest first. */
export const PLAY_CHECK_VERDICT_ORDER: readonly PlayCheckVerdict[] = ['normal', 'unusual', 'abnormal']

/**
 * Look of each verdict: icon, badge, text accents (`heading` for its name),
 * and its segment of the verdict scale (`meter` when it holds the player,
 * `track` otherwise).
 */
export const PLAY_CHECK_VERDICT_LOOKS: Record<PlayCheckVerdict, { icon: IconNode; badge: string; text: string; heading: string; meter: string; track: string }> = {
  normal: {
    icon: CircleCheck,
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    text: 'text-emerald-600',
    heading: 'text-emerald-700',
    meter: 'bg-emerald-500',
    track: 'bg-emerald-200',
  },
  unusual: {
    icon: CircleHelp,
    badge: 'bg-amber-50 text-amber-700 ring-amber-200',
    text: 'text-amber-600',
    heading: 'text-amber-700',
    meter: 'bg-amber-500',
    track: 'bg-amber-200',
  },
  // A light red and a sparkle, not a warning: the highest level reads as
  // "stands out", a statistical estimate rather than an accusation.
  abnormal: {
    icon: Sparkles,
    badge: 'bg-rose-50 text-rose-500 ring-rose-200/70',
    text: 'text-rose-500',
    heading: 'text-rose-500',
    meter: 'bg-rose-400',
    track: 'bg-rose-200',
  },
}

/** A PSN ID is 3–16 letters, digits, `-` or `_`. */
const PSNID = /^[\w-]{3,16}$/

/**
 * The page state kept in the URL: `?psnid=` picks the player, `&set=` the
 * trophy set. Anything malformed reads as absent.
 */
export function parsePlayCheckQuery(query: LocationQuery): { psnid: string; set: number | null; saveImport: boolean } {
  const first = (value: LocationQuery[string]) => (Array.isArray(value) ? value[0] : value) ?? ''
  const psnid = first(query.psnid).trim()
  const set = Number(first(query.set))
  const valid = PSNID.test(psnid) && Number.isInteger(set) && set > 0
  return {
    psnid: PSNID.test(psnid) ? psnid : '',
    set: valid ? set : null,
    // A game that carries over saves, opened from the list with them shown: score it anyway.
    saveImport: valid && first(query.save_import) === '1',
  }
}

/** Whether a typed PSN ID is worth sending. */
export const isPsnid = (value: string) => PSNID.test(value.trim())

/**
 * A share (0–1) as a percentage with no trailing zeros: 0.99 → "99%",
 * 0.9997 → "99.97%". Rounded down, so 0.99996 never reads as "100%".
 */
export function sharePercent(share: number, locale = 'en-US'): string {
  const value = Math.floor(share * 10_000) / 100
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value) + '%'
}

/** Deduction for display: one decimal, e.g. 3.52 → "3.5". */
export const formatPoints = (points: number) => (Math.round(points * 10) / 10).toFixed(1)

/**
 * A total deduction as the API rounds it (two decimals at most), so a total
 * never prints the same as the line it is just above: 7.34 → "7.34",
 * 22.3 → "22.3", 0 → "0".
 */
export const formatTotal = (points: number) => String(Math.round(points * 100) / 100)

/** How strongly a timeline row is flagged, by the heaviest evidence naming it. */
export function flagLevel(weight: number | null): 'none' | 'weak' | 'strong' {
  if (weight == null) return 'none'
  return weight >= 3 ? 'strong' : 'weak'
}
