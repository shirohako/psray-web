/**
 * Play check service — "is this normal play?" (`/play-check/:psnid/...`).
 *
 * Scores one player's trophy timeline in a popular game against the patterns
 * almost every platinum holder follows (which trophy comes when, which comes
 * first, how far apart they are). Only games the player has a platinum for
 * on the site are scored. Built on `useApi()`, so errors surface as
 * {@link ApiError}: `USER_NOT_FOUND`, `USER_BANNED`, `PROFILE_NOT_PUBLIC`,
 * `NO_GAME_RECORDS` (nothing synced yet, or every game hidden),
 * `TROPHY_SET_NOT_FOUND`, `TOO_MANY_REQUESTS`.
 */

import type { SaveTransferTier } from '~/services/saveTransfers'
import type { TrophyType } from '~/services/trophies'

/** Whether the set could be scored; anything but `ok` carries no score. */
export type PlayCheckStatus =
  | 'ok'
  | 'not_hot'
  | 'no_model'
  | 'save_import'
  | 'insufficient'
  | 'no_trophies'
  /** The site's record of this game has no platinum yet. */
  | 'not_platinum'
  | 'timestamps_incomplete'

export type PlayCheckVerdict = 'normal' | 'unusual' | 'abnormal'

export type PlayCheckDimension = 'position' | 'order' | 'time'

/**
 * What a piece of evidence says, and how to read `observed` / `expected`:
 * - `position_early` / `position_late`: the trophy's place among the base
 *   game's trophies (1-based) vs. the earliest / latest place `share` of
 *   players got it at;
 * - `order`: `trophies[1]` came `observed` seconds before `trophies[0]`,
 *   while `share` of players got `trophies[0]` first;
 * - `gap`: the two trophies came `observed` seconds apart, while `share` of
 *   players took at least `expected` seconds;
 * - `duration`: first trophy to platinum took `observed` seconds vs. at least
 *   `expected` for `share` of players (no trophies attached).
 */
export type PlayCheckEvidenceKind = 'position_early' | 'position_late' | 'order' | 'gap' | 'duration'

export interface PlayCheckTrophy {
  id: number
  psn_trophy_id: number
  name: string
  /** Description in the viewer's language; null when the trophy has none. */
  detail: string | null
  type: TrophyType
  icon_url: string
  earned_at: string | null
}

export interface PlayCheckEvidence {
  dimension: PlayCheckDimension
  kind: PlayCheckEvidenceKind
  /** Points this deducts: −log10 of how rarely players break the pattern. */
  weight: number
  /** At least 10× faster than the fastest players. */
  hard: boolean
  observed: number
  /** For `order`: how far apart the two trophies usually are (reference players' median, seconds). */
  expected: number
  /** Share of reference players who follow the pattern, 0–1. */
  share: number
  trophies: PlayCheckTrophy[]
}

export interface PlayCheckTimelineEntry extends PlayCheckTrophy {
  /** `default` for the base game, otherwise the DLC group. */
  psn_group_id: string
  /** Seconds since the previous trophy in the timeline; null for the first. */
  gap_seconds: number | null
  /** Highest deduction of any evidence naming this trophy; null when none. */
  flag_weight: number | null
}

/** The player also has progress on another edition of the same game. */
export interface PlayCheckHint {
  type: 'stack_progress'
  trophy_set: { id: number; name: string; platform: string[]; icon_url: string }
  progress: number
  first_earned_at: string | null
  last_earned_at: string | null
}

export interface PlayCheckSet {
  id: number
  name: string
  platform: string[]
  icon_url: string
}

export interface PlayCheckResult {
  status: PlayCheckStatus
  user: { psnid: string; avatar_url: string | null }
  trophy_set: PlayCheckSet & { np_communication_id: string; platinum_achievers: number }
  /** Trophies in the base game, platinum excluded: the "out of N" for positions. */
  base_trophies: number
  progress: {
    progress: number
    earned_platinum: boolean
    first_earned_at: string | null
    last_earned_at: string | null
  } | null
  model: {
    status: 'ready' | 'save_import' | 'insufficient'
    /** Algorithm version: goes up only when the method changes (older models are then dropped); monthly rebuilds keep it. */
    version: number
    reference_count: number
    burst_rate: number
    /** Patterns in the model per dimension; `null` when the model has none (too few reference players). */
    rule_counts: Record<PlayCheckDimension, number> | null
    /**
     * Reference platinum holders' own total deductions: `share` of them are at
     * or below `score` (`share` 1 is the highest). `null` when the model has no patterns.
     */
    score_quantiles: { share: number, score: number }[] | null
    built_at: string | null
  } | null
  hints: PlayCheckHint[]
  /**
   * A game that carries over saves, normally not checked: scored only when
   * asked (`check(…, true)`), and then the result says it isn't reliable.
   */
  save_import: boolean
  /**
   * The published save transfer entry the set belongs to (any tier), for a link
   * to `/tools/save-transfer#st-{id}`; `null` when it's in none. `excluded`:
   * this set is why the status is `save_import`.
   */
  save_transfer: {
    id: number
    generation: 'ps4' | 'ps5'
    /** What happens on this set when a save from the other generation is loaded. */
    tier: SaveTransferTier | null
    excluded: boolean
    to_ps5: SaveTransferTier | null
    to_ps4: SaveTransferTier | null
  } | null
  timeline: PlayCheckTimelineEntry[]
  // Present only when `status === 'ok'`.
  verdict?: PlayCheckVerdict
  /** Highest reference quantile the score is above (0 = at or below the median). */
  percentile?: number
  score?: number
  dimensions?: Record<PlayCheckDimension, number>
  /** Patterns broken, before each trophy is counted once per dimension. */
  violations?: number
  violation_counts?: Record<PlayCheckDimension, number>
  /** Evidence found in all; `evidence` keeps the strongest few. */
  evidence_total?: number
  evidence?: PlayCheckEvidence[]
}

export interface PlayCheckGame {
  trophy_set: PlayCheckSet
  /** Below 100 when DLC trophies are missing; the platinum is always there. */
  progress: number
  last_earned_at: string | null
  /** Carries over saves: listed only when asked for, and its verdict isn't reliable. */
  save_import: boolean
  /**
   * Total deduction and verdict, the same as opening the game gives. `null`
   * only if the player has no timestamped trophies there.
   */
  score: number | null
  verdict: PlayCheckVerdict | null
}

/** One page of the player's platinum games that can be checked, most recently played first. */
export interface PlayCheckGames {
  user: { psnid: string; avatar_url: string | null }
  games: PlayCheckGame[]
}

export interface PlayCheckGamesMeta {
  page: number
  per_page: number
  /** This player's games in the list (with `saveImport`, the games that carry over saves too). */
  total: number
  total_pages: number
  /** Trophy sets the tool can check site-wide (a ready model). */
  supported_total: number
  /** This player's games that carry over saves and can be listed on request; sent either way. */
  save_import_total: number
}

export function usePlayCheck() {
  const { get, raw } = useApi()

  return {
    /** `saveImport`: also list the games that carry over saves (normally left out). */
    games: (psnid: string, page = 1, saveImport = false) =>
      raw.get<PlayCheckGames, PlayCheckGamesMeta>(`/play-check/${encodeURIComponent(psnid)}/games`, {
        query: saveImport ? { page, save_import: 1 } : { page },
      }),
    /** `saveImport`: score a game that carries over saves too (normally `status: 'save_import'`). */
    check: (psnid: string, trophySetId: number, saveImport = false) =>
      get<PlayCheckResult>(`/play-check/${encodeURIComponent(psnid)}/${trophySetId}`, saveImport ? { query: { save_import: 1 } } : undefined),
  }
}
