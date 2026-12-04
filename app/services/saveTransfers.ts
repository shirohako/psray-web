/**
 * Save transfer service — the "carry your save over" tool (`/tools/save-transfer`),
 * mirroring `GET /save-transfers` (API docs: `docs/api/save-transfers`).
 *
 * One entry is a game whose PS4 and PS5 versions have separate trophy lists,
 * where loading a save from one version makes the other's trophies unlock on
 * their own. Each direction has its own tier: `to_ps5` is what happens on the
 * PS5 list when a PS4 save is carried over, `to_ps4` the other way round;
 * `null` means that direction doesn't work.
 */

/** `instant`: everything pops, platinum included. `partial`: a batch pops, the rest is still to do. `retrigger`: the save carries over but trophies have to be earned again from it. */
export type SaveTransferTier = 'instant' | 'partial' | 'retrigger'

export type SaveTransferGeneration = 'ps4' | 'ps5'

export type SaveTransferFlag =
  | 'in_game_transfer'
  | 'cloud_storage'
  | 'keep_pre_trophy_save'
  | 'dlc_not_carried'
  | 'publisher_account'
  | 'account_progress'
  | 'upgrade_required'

/** How strongly PSRay's own records back the entry up (weekly check). */
export type SaveTransferSupport = 'confirmed' | 'weak' | 'none' | 'insufficient'

export interface SaveTransferSet {
  id: number
  /** In the viewer's language when a translation exists. */
  name: string
  platform: string[]
  region: string | null
  icon_url: string
  owners: number
  has_platinum: boolean
}

export interface SaveTransferEntry {
  id: number
  /** Display name: an admin's title, else the most-owned list's localized name (PS5 first). */
  title: string
  /** The list's own name when `title` was translated from it; `null` when an admin set the title. */
  original_title: string | null
  game_id: number | null
  to_ps5: SaveTransferTier | null
  to_ps4: SaveTransferTier | null
  flags: SaveTransferFlag[]
  /** Short notes keyed by interface locale (`en`, `zh-Hans`, …); any may be missing. */
  notes: Partial<Record<string, string>>
  /** Checked by hand against PSRay's records. */
  verified: boolean
  support: SaveTransferSupport | null
  /** Players on PSRay who were seen doing it (estimated from a sample). */
  transfer_players: number
  /** Total owners of the entry's lists. */
  popularity: number
  published_at: string | null
  /** Trophy lists on each side, most owned first (several when regions have their own list). */
  sides: Record<SaveTransferGeneration, SaveTransferSet[]>
}

/** `GET /save-transfers`: one page of the filtered list. */
export interface SaveTransferListMeta {
  page: number
  per_page: number
  /** Games matching the filters. */
  total: number
  total_pages: number
  /** Every published game, whatever the filters: `0` means the list itself is empty. */
  listed: number
  /** Games per tier (in either direction), whatever the filters: the legend's counts. */
  tiers: Record<SaveTransferTier, number>
  /** Games the same search and direction find across every tier. */
  any_tier: number
  /** When the weekly check last ran; `null` before its first run. */
  scanned_at: string | null
}

/** The list's filters as the API takes them; see {@link saveTransferApiQuery}. */
export type SaveTransferApiQuery = Partial<Record<'q' | 'dir' | 'tier' | 'sort', string>> & { per_page: number }

/** `GET /save-transfers/{id}/locate`: the view (filters and page) to show a game in. `null`: any. */
export interface SaveTransferView {
  q: string | null
  dir: 'to_ps5' | 'to_ps4' | 'both' | null
  tier: SaveTransferTier | null
  sort: 'popular' | 'name' | 'latest'
  page: number
}

export function useSaveTransfers() {
  const { get } = useApi()

  return {
    /** Where a game is: in the given view if it matches, else on its own tier with no search or direction. */
    locate: (id: number, query: SaveTransferApiQuery) => get<SaveTransferView>(`/save-transfers/${id}/locate`, { query }),
  }
}
