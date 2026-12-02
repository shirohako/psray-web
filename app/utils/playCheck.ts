import { ArrowDownUp, CircleCheck, CircleHelp, ListOrdered, Timer, TriangleAlert, type IconNode } from 'lucide'
import type { LocationQuery } from 'vue-router'
import type { PlayCheckDimension, PlayCheckVerdict } from '~/services/playCheck'

/**
 * Framework-free helpers for the play check tool (`/tools/play-check`).
 * Messages live under `playCheck.*`.
 */

/** Platinum holders a trophy set needs before it gets a model (API `play_check.min_platinum`). */
export const PLAY_CHECK_MIN_PLATINUM = 2000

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

/** The verdicts, mildest first. */
export const PLAY_CHECK_VERDICT_ORDER: readonly PlayCheckVerdict[] = ['normal', 'unusual', 'abnormal']

/** Look of each verdict: icon, badge, and the accent used for the normality meter. */
export const PLAY_CHECK_VERDICT_LOOKS: Record<PlayCheckVerdict, { icon: IconNode; badge: string; meter: string; text: string }> = {
  normal: {
    icon: CircleCheck,
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    meter: 'bg-emerald-500',
    text: 'text-emerald-600',
  },
  unusual: {
    icon: CircleHelp,
    badge: 'bg-amber-50 text-amber-700 ring-amber-200',
    meter: 'bg-amber-500',
    text: 'text-amber-600',
  },
  abnormal: {
    icon: TriangleAlert,
    badge: 'bg-rose-50 text-rose-700 ring-rose-200',
    meter: 'bg-rose-500',
    text: 'text-rose-600',
  },
}

/** A PSN ID is 3–16 letters, digits, `-` or `_`. */
const PSNID = /^[\w-]{3,16}$/

/**
 * The page state kept in the URL: `?psnid=` picks the player, `&set=` the
 * trophy set. Anything malformed reads as absent.
 */
export function parsePlayCheckQuery(query: LocationQuery): { psnid: string; set: number | null } {
  const first = (value: LocationQuery[string]) => (Array.isArray(value) ? value[0] : value) ?? ''
  const psnid = first(query.psnid).trim()
  const set = Number(first(query.set))
  return {
    psnid: PSNID.test(psnid) ? psnid : '',
    set: PSNID.test(psnid) && Number.isInteger(set) && set > 0 ? set : null,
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

/** How strongly a timeline row is flagged, by the heaviest evidence naming it. */
export function flagLevel(weight: number | null): 'none' | 'weak' | 'strong' {
  if (weight == null) return 'none'
  return weight >= 3 ? 'strong' : 'weak'
}
