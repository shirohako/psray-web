import type { LocationQuery } from 'vue-router'
import type { SaveTransferApiQuery, SaveTransferEntry, SaveTransferGeneration, SaveTransferSet, SaveTransferTier } from '~/services/saveTransfers'

/** Tiers from most to least automatic: legend order. */
export const SAVE_TRANSFER_TIERS: readonly SaveTransferTier[] = ['instant', 'partial', 'retrigger']

/** Which way saves can go (the direction filter): one way, or both ways. */
export type SaveTransferDirection = 'to_ps5' | 'to_ps4' | 'both'

/**
 * Colours per tier: instant uses the platinum cyan, partial sky, retrigger slate.
 * `line` / `head` draw a card's route arrow (dashed for retrigger: the trophies don't pop on their own);
 * `text` colours a tier's name written without the pill (the legend's tiles on phones).
 */
export const SAVE_TRANSFER_TIER_CLASS: Record<SaveTransferTier, { badge: string, text: string, dot: string, ring: string, line: string, head: string }> = {
  instant: { badge: 'bg-cyan-50 text-cyan-700 ring-cyan-200', text: 'text-cyan-700', dot: 'bg-cyan-400', ring: 'ring-cyan-300', line: 'border-cyan-400', head: 'text-cyan-400' },
  partial: { badge: 'bg-sky-50 text-sky-700 ring-sky-200', text: 'text-sky-700', dot: 'bg-sky-400', ring: 'ring-sky-300', line: 'border-sky-400', head: 'text-sky-400' },
  retrigger: { badge: 'bg-slate-100 text-slate-600 ring-slate-200', text: 'text-slate-600', dot: 'bg-slate-400', ring: 'ring-slate-300', line: 'border-dashed border-slate-400', head: 'text-slate-400' },
}

/** The side a direction sends from and the side it lands on. */
export function saveTransferSides(direction: 'to_ps5' | 'to_ps4'): { from: SaveTransferGeneration, to: SaveTransferGeneration } {
  return direction === 'to_ps5' ? { from: 'ps4', to: 'ps5' } : { from: 'ps5', to: 'ps4' }
}

/** Anchor id of an entry on the tool page: Play Check links to `/tools/save-transfer#st-{id}`. */
export function saveTransferAnchor(id: number): string {
  return `st-${id}`
}

/** A trophy list as a card keeps it. */
export type SaveTransferRowSet = Pick<SaveTransferSet, 'id' | 'name' | 'region' | 'owners' | 'icon_url' | 'platform'>

/** An entry as a card shows it. */
export interface SaveTransferRow extends Pick<SaveTransferEntry,
  'id' | 'title' | 'original_title' | 'to_ps5' | 'to_ps4' | 'flags' | 'notes' | 'verified' | 'published_at'> {
  /**
   * Each side's lists, most owned first: the first is the card's cover (linking
   * to `/trophies/{id}`), the others open from "+N regional lists". Empty when
   * the game has no list on that side.
   */
  sides: Record<SaveTransferGeneration, SaveTransferRowSet[]>
}

/**
 * The note in the viewer's locale. Traditional Chinese falls back to the
 * Simplified note, everyone else to English; a note only in another script
 * (most community notes are Chinese or English) isn't shown.
 */
export function saveTransferNote(notes: Partial<Record<string, string>>, locale: string): string | null {
  return notes[locale] ?? (locale === 'zh-Hant' ? notes['zh-Hans'] : undefined) ?? notes.en ?? null
}

export type SaveTransferSort = 'popular' | 'name' | 'latest'

/** The tier the tool opens on. `?tier=all` shows every tier. */
export const SAVE_TRANSFER_DEFAULT_TIER: SaveTransferTier = 'instant'

/** Cards per page (two columns from `lg` up). */
export const SAVE_TRANSFER_PAGE_SIZE = 20

/** The page state kept in the URL; anything malformed reads as the default. */
export interface SaveTransferQuery {
  q: string
  dir: SaveTransferDirection | null
  /** `null`: every tier (`?tier=all`). Without the parameter it's {@link SAVE_TRANSFER_DEFAULT_TIER}. */
  tier: SaveTransferTier | null
  sort: SaveTransferSort
  /** 1-based; the page shows the last page for one past the end. */
  page: number
}

export function parseSaveTransferQuery(query: LocationQuery): SaveTransferQuery {
  const first = (value: LocationQuery[string]) => ((Array.isArray(value) ? value[0] : value) ?? '').trim()
  const dir = first(query.dir)
  const tier = first(query.tier)
  const sort = first(query.sort)
  const page = first(query.page)
  return {
    q: first(query.q).slice(0, 100),
    dir: dir === 'to_ps5' || dir === 'to_ps4' || dir === 'both' ? dir : null,
    tier: tier === 'all' ? null : (SAVE_TRANSFER_TIERS as readonly string[]).includes(tier) ? tier as SaveTransferTier : SAVE_TRANSFER_DEFAULT_TIER,
    sort: sort === 'name' || sort === 'latest' ? sort : 'popular',
    page: /^[1-9]\d{0,3}$/.test(page) ? Number(page) : 1,
  }
}

/** The query for a state, defaults left out (so the bare tool has a bare URL). */
export function saveTransferQueryString(state: SaveTransferQuery): Record<string, string> {
  const query: Record<string, string> = {}
  if (state.q) query.q = state.q
  if (state.dir) query.dir = state.dir
  if (state.tier !== SAVE_TRANSFER_DEFAULT_TIER) query.tier = state.tier ?? 'all'
  if (state.sort !== 'popular') query.sort = state.sort
  if (state.page > 1) query.page = String(state.page)
  return query
}

/** The filters of a list request for a state, defaults left out (no `tier`: every tier, as in the page's `?tier=all`). */
export function saveTransferApiQuery(state: Omit<SaveTransferQuery, 'page'>): SaveTransferApiQuery {
  const query: SaveTransferApiQuery = { per_page: SAVE_TRANSFER_PAGE_SIZE }
  if (state.q) query.q = state.q
  if (state.dir) query.dir = state.dir
  if (state.tier) query.tier = state.tier
  if (state.sort !== 'popular') query.sort = state.sort
  return query
}

/** `GET /save-transfers` for a state, page included. */
export function saveTransferListPath(state: SaveTransferQuery): string {
  const params = new URLSearchParams({ page: String(state.page) })
  for (const [key, value] of Object.entries(saveTransferApiQuery(state))) params.set(key, String(value))
  return `/save-transfers?${params}`
}
