/**
 * Trophies service — the trophy-set detail page (`/trophies/:id`).
 *
 * Mirrors the `profile.ts` pattern: typed shapes for `GET /trophies/:id` plus a
 * thin `useTrophies()` built on `useApi()`. The page itself renders server-side,
 * so its setup calls `useApiFetch<TrophySetDetail>('/trophies/:id')` directly.
 */

import type { SeriesMembership } from '~/services/series'
import type { GameBrowseItem } from '~/services/games'

export type TrophyType = 'platinum' | 'gold' | 'silver' | 'bronze'

export type Rarity = 'COMMON' | 'UNCOMMON' | 'RARE' | 'VERY RARE' | 'ULTRA RARE'

export type ApiDate = number | string

/** Trophy tier counts. */
export interface DefinedTrophies {
  bronze: number
  silver: number
  gold: number
  platinum: number
}

/** One trophy within a group. */
export interface Trophy {
  /** Database primary key (matches `viewer_progress.earned_trophies` ids). */
  id: number
  trophy_group_id: number
  type: TrophyType
  np_communication_id: string
  psn_group_id: string
  /** PSN in-group index (0-based). */
  psn_trophy_id: number
  name: string
  detail: string
  icon_url: string
  is_hidden: boolean
  /** PSN official earn rate, %. */
  psn_earned_rate: number | string
  /** Site-wide earn rate, %. */
  psray_rate: number
  earned_count: number
  rarity: Rarity
  /** Number of community guides/tips. */
  tip_count: number
  /** PS5 progress trophies only: the target (e.g. 50 for "defeat 50 enemies"); null otherwise. */
  progress_target?: number | null
  /** Title in `display_language`; falls back to `name` when untranslated. */
  localized_name?: string
  /** Description in `display_language`; falls back to `detail`. */
  localized_detail?: string
  /** Present only when the request carried a `psnid`. */
  earned_by_viewer?: boolean
}

/**
 * Another set in the same stack: the same game with identical trophies, sold as
 * a separate store entry (another region or platform). Stacked sets lend each
 * other the official translations they lack and share trophy tips.
 */
export interface TrophySetRef {
  id: number
  platform: string[]
  region: string | null
}

/** A language this set can be displayed in (the title rendered in that language). */
export interface AvailableLanguage {
  /** PSN language code, e.g. `zh-Hant`. */
  language_code: string
  is_default: boolean
  /** `official` (PSN) or `manual` (made on this site for a language PSN lacks; shown as unofficial). */
  source: string
  /** The set's title in this language. */
  name: string
  /**
   * The stacked set this official translation is borrowed from, because this
   * set lacks the language; `null` (or missing, from older APIs) for the set's
   * own languages and unofficial translations.
   */
  from_trophy_set?: TrophySetRef | null
}

/** Server-side ordering supported by `GET /trophies`. */
export type TrophyBrowseSort = 'newest' | 'trending' | 'popular'

/** One trophy set returned by the public, paginated trophy browser. */
export interface TrophyBrowseItem {
  id: number
  np_communication_id: string
  /** Original/base-table title. */
  name: string
  /** Title selected from `lang` / `Accept-Language`; always use this in the UI. */
  localized_name: string
  default_language: string | null
  display_language: string
  available_languages: AvailableLanguage[]
  platform: string[]
  /** Store region label (`EU`, `NA`, `JP`, `AS`…; not a country code), `null` when unknown. */
  region: string | null
  icon_url: string
  defined_trophies: DefinedTrophies
  owners: number
  completed_players: number
  completion_rate: number | null
  platinum_achievers: number
  platinum_rate: number | null
  recent_players: number
  average_progress: number
  /** All duration fields are seconds and are null when no sample exists. */
  average_completion_time: number | null
  median_completion_time: number | null
  p10_completion_time: number | null
  fastest_completion_time: number | null
  median_platinum_time: number | null
  difficult_trophy_count: number
  /** Official translations excluding the default language. */
  translation_count: number
  /** `null` for a handful of rows migrated in June 2026 without one. */
  created_at: string | null
  updated_at: string
}

export interface TrophyBrowseMeta {
  page: number
  per_page: number
  total: number
  total_pages: number
}

export interface TrophyBrowseQuery {
  page?: number
  per_page?: number
  sort?: TrophyBrowseSort
  q?: string
  'platform[]'?: string[]
  /** Query-string boolean encoded as 1/0 for backend validation. */
  has_platinum?: 0 | 1
  owners_min?: number
  owners_max?: number
  platinum_rate_min?: number
  platinum_rate_max?: number
  lang?: string
}

/** A trophy group (base game, or a DLC). */
export interface TrophyGroup {
  id: number
  /** PSN internal group id, e.g. `default`. */
  psn_group_id: string
  name: string
  detail: string
  icon_url: string
  defined_trophies: DefinedTrophies
  /** Group title in `display_language`; falls back to `name`. */
  localized_name?: string
  /** Group intro in `display_language`; falls back to `detail`. */
  localized_detail?: string
  trophies: Trophy[]
}

/** Title-level metadata + aggregate stats for the whole set. */
export interface TrophySetDetailInfo {
  id: number
  np_communication_id: string
  version: string
  platform: string[]
  name: string
  detail: string
  icon_url: string
  has_trophy_groups: boolean
  np_service_name: string
  defined_trophies: DefinedTrophies
  default_language: string | null
  owners: number
  recent_players: number
  /** Average completion across owners, 0–100. */
  average_progress: number
  completed_players: number
  platinum_achievers: number
  favorite_count: number
  wishlist_count: number
  review_count: number
  game_id: number | null
  region: string | null
  /** All duration fields are seconds and are null when no sample exists. */
  average_completion_time: number | null
  median_completion_time: number | null
  /** 10th percentile using nearest-rank, based on public 100% records. */
  p10_completion_time: number | null
  fastest_completion_time: number | null
  /** Median duration among public players who earned the platinum trophy. */
  median_platinum_time: number | null
  /** Trophies whose PSN official earn rate is strictly below 5%. */
  difficult_trophy_count: number
  /** Official translations excluding the default language. */
  translation_count: number
  /** `null` for a handful of rows migrated in June 2026 without one. */
  created_at: string | null
  updated_at: string
}

/**
 * A regional / cross-platform variant of the current set — the same game
 * published as a separate store entry. Icon, name and trophy counts are
 * (almost) identical across variants; what actually differs is `platform`,
 * `region` and `owners`, so the UI surfaces only those.
 */
export interface SimilarTrophySet {
  id: number
  np_communication_id: string
  name: string
  platform: string[]
  icon_url: string
  defined_trophies: DefinedTrophies
  default_language: string | null
  region: string | null
  owners: number
  /** In the same stack as the current set: identical trophies, translations and tips shared. */
  same_stack?: boolean
}

/** A recent player of this title. */
export interface RecentPlayer {
  rank?: number
  psnid: string
  avatar_url: string
  /** ISO 3166-1 alpha-2 (e.g. `JP`); `null` when PSN didn’t tell us. */
  country: string | null
  /** Completion percent, 0–100. */
  progress: number
  earned_platinum: number
  earned_gold?: number
  earned_silver?: number
  earned_bronze?: number
  first_earned_at?: number | string | null
  last_earned_at: number | string
  duration?: number | null
}

/** The queried user's progress on this set (only when `psnid` was passed). */
export interface ViewerProgress {
  psnid: string
  avatar_url: string
  /** Optional ISO country code; older API responses may omit it. */
  country?: string | null
  progress: number
  earned_bronze: number
  earned_silver: number
  earned_gold: number
  earned_platinum: number
  /** `null` when no earned trophy has a timestamp. */
  first_earned_at: ApiDate | null
  last_earned_at: ApiDate | null
  duration?: number | null
  /**
   * True when at least one earned trophy has no timestamp (early PSN titles).
   * `duration` is then meaningless and first/last only cover the timed trophies.
   */
  timestamps_incomplete?: boolean
  /** Database ids of earned trophies, in earned order (compare against `Trophy.id`). */
  earned_trophies: number[]
  /**
   * Map of earned trophy db id → the timestamp the viewer earned it; `null` when
   * the trophy is earned but PSN never recorded when.
   */
  earned_trophies_at?: Record<string, ApiDate | null>
  /**
   * PS5 progress trophies the viewer has started but not earned: trophy db id →
   * current progress. Earned ones aren't here (they count as done); started-but-zero
   * ones aren't either (show 0 / target).
   */
  trophy_progress?: Record<string, TrophyProgressValue>
}

/** The viewer's current value on one PS5 progress trophy. */
export interface TrophyProgressValue {
  progress: number
  /** When it last moved, if PSN said. */
  progressed_at: ApiDate | null
}

/** Per-trophy view of `ViewerProgress`, keyed by trophy db id on the set page. */
export interface EarnedInfo {
  /** 0-based position in the viewer's chronological earned order. */
  rank: number
  earnedAt: ApiDate | null
  /** Seconds since the previously earned trophy (`null` for the first). */
  sincePrev: number | null
  /** Earned, but PSN never recorded when (`earned_trophies_at[id] === null`). */
  timestampMissing: boolean
}

/** Full payload of `GET /trophies/:id`. */
export interface TrophySetDetail {
  trophy_set: TrophySetDetailInfo
  /**
   * Language the server best-matched this payload to (a `language_code`);
   * `null` when nothing matched and the set's default language is unknown —
   * the text is then the base table's.
   */
  display_language: string | null
  /** Every language this set can be switched to. */
  available_languages: AvailableLanguage[]
  groups: TrophyGroup[]
  recent_players: RecentPlayer[]
  similar_trophy_sets?: SimilarTrophySet[]
  /** The game this set belongs to; `null` when it isn't linked to one. */
  game?: GameBrowseItem | null
  /** Published series the set is part of, with its stage. */
  series?: SeriesMembership[]
  viewer_progress: ViewerProgress | null
}

/** Player-ranking modes for `GET /trophies/:id/players`. */
export type PlayerRankType = 'recent' | 'progress' | 'speedrun'

/** A ranked player row from `GET /trophies/:id/players`. */
export interface PlayerRanking {
  rank: number
  psnid: string
  avatar_url: string
  /** ISO 3166-1 alpha-2 (e.g. `JP`); `null` when PSN didn’t tell us. */
  country: string | null
  /** Completion percent, 0–100. */
  progress: number
  earned_platinum: number
  earned_gold: number
  earned_silver: number
  earned_bronze: number
  first_earned_at: number | string | null
  last_earned_at: number | string | null
  /** Completion time in seconds (last − first earned); `null` when unfinished. */
  duration: number | null
}

export interface PlayersMeta {
  page: number
  per_page: number
  total: number
  total_pages: number
}

/** A player who recently earned a specific trophy (`GET /trophies/trophy/:id/players`). */
export interface TrophyPlayer {
  psnid: string
  avatar_url: string
  /** ISO 3166-1 alpha-2 (e.g. `JP`); `null` when PSN didn’t tell us. */
  country: string | null
  /** Unix seconds — when this player earned the trophy. */
  earned_at: number
}

export function useTrophies() {
  const { raw } = useApi()

  return {
    /** Ranked players for a set (paginated — returns the `{ data, meta }` envelope). */
    players: (id: number | string, query?: { type?: PlayerRankType; page?: number }) =>
      raw.get<PlayerRanking[], PlayersMeta>(`/trophies/${id}/players`, { query }),

    /**
     * Players who recently earned a single trophy (returns the `{ data, meta }` envelope).
     * `order`: `desc` = most recent first (default), `asc` = earliest first.
     */
    trophyPlayers: (trophyId: number | string, query?: { page?: number; order?: 'desc' | 'asc' }) =>
      raw.get<TrophyPlayer[], PlayersMeta>(`/trophies/trophy/${trophyId}/players`, { query }),

  }
}
