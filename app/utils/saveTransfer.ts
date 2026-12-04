import type { LocationQuery } from 'vue-router'
import type { SaveTransferEntry, SaveTransferGeneration, SaveTransferSet, SaveTransferTier } from '~/services/saveTransfers'

/** Tiers from most to least automatic: legend order, and which one wins when both directions apply. */
export const SAVE_TRANSFER_TIERS: readonly SaveTransferTier[] = ['instant', 'partial', 'retrigger']

/** Which way saves can go: a filter, and the arrow between the two sides. */
export type SaveTransferDirection = 'to_ps5' | 'to_ps4' | 'both'

export function saveTransferDirection(entry: Pick<SaveTransferEntry, 'to_ps5' | 'to_ps4'>): SaveTransferDirection | null {
  if (entry.to_ps5 && entry.to_ps4) return 'both'
  if (entry.to_ps5) return 'to_ps5'
  if (entry.to_ps4) return 'to_ps4'
  return null
}

/** The entry's best tier over both directions (what the tier filter and legend count). */
export function saveTransferBestTier(entry: Pick<SaveTransferEntry, 'to_ps5' | 'to_ps4'>): SaveTransferTier | null {
  return SAVE_TRANSFER_TIERS.find(tier => entry.to_ps5 === tier || entry.to_ps4 === tier) ?? null
}

/**
 * Colours per tier: instant uses the platinum cyan, partial sky, retrigger slate.
 * `line` / `head` draw a card's route arrow (dashed for retrigger: the trophies don't pop on their own).
 */
export const SAVE_TRANSFER_TIER_CLASS: Record<SaveTransferTier, { badge: string, dot: string, ring: string, line: string, head: string }> = {
  instant: { badge: 'bg-cyan-50 text-cyan-700 ring-cyan-200', dot: 'bg-cyan-400', ring: 'ring-cyan-300', line: 'border-cyan-400', head: 'text-cyan-400' },
  partial: { badge: 'bg-sky-50 text-sky-700 ring-sky-200', dot: 'bg-sky-400', ring: 'ring-sky-300', line: 'border-sky-400', head: 'text-sky-400' },
  retrigger: { badge: 'bg-slate-100 text-slate-600 ring-slate-200', dot: 'bg-slate-400', ring: 'ring-slate-300', line: 'border-dashed border-slate-400', head: 'text-slate-400' },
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

/**
 * An entry as the tool page keeps it (the page is server-rendered with the
 * whole list in its payload, so only what the cards and filters use), with
 * every list's name folded into `aliases` for the search box.
 */
export interface SaveTransferRow extends Pick<SaveTransferEntry,
  'id' | 'title' | 'original_title' | 'to_ps5' | 'to_ps4' | 'flags' | 'notes' | 'verified' | 'published_at'> {
  /**
   * Each side's lists, most owned first: the first is the card's cover (linking
   * to `/trophies/{id}`), the others open from "+N regional lists". Empty when
   * the game has no list on that side.
   */
  sides: Record<SaveTransferGeneration, SaveTransferRowSet[]>
  /** Other names the game goes by (regional lists), newline-separated, without the title. */
  aliases: string
}

export function toSaveTransferRow(entry: SaveTransferEntry): SaveTransferRow {
  const names: string[] = []
  for (const name of [entry.title, entry.original_title, ...entry.sides.ps4.map(set => set.name), ...entry.sides.ps5.map(set => set.name)]) {
    if (name && !names.some(known => known.toLocaleLowerCase() === name.toLocaleLowerCase())) names.push(name)
  }
  const side = (generation: SaveTransferGeneration): SaveTransferRowSet[] =>
    entry.sides[generation].map(({ id, name, region, owners, icon_url, platform }) => ({ id, name, region, owners, icon_url, platform }))
  return {
    id: entry.id,
    title: entry.title,
    original_title: entry.original_title,
    to_ps5: entry.to_ps5,
    to_ps4: entry.to_ps4,
    flags: entry.flags,
    notes: entry.notes,
    verified: entry.verified,
    published_at: entry.published_at,
    sides: { ps4: side('ps4'), ps5: side('ps5') },
    aliases: names.slice(1).join('\n'),
  }
}

/** Text the search box matches: the title and every other name, case-folded. */
export function saveTransferHaystack(row: SaveTransferRow): string {
  return `${row.title}\n${row.aliases}`.toLocaleLowerCase()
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

/** The page (1-based) that the `index`-th game of the filtered list is on. */
export function saveTransferPageOf(index: number): number {
  return Math.floor(Math.max(index, 0) / SAVE_TRANSFER_PAGE_SIZE) + 1
}

/** Whether an entry passes the filters (search, direction, tier). */
export function saveTransferMatches(entry: Pick<SaveTransferEntry, 'to_ps5' | 'to_ps4'>, state: SaveTransferQuery, haystack: string): boolean {
  if (state.dir) {
    const direction = saveTransferDirection(entry)
    if (state.dir === 'both' ? direction !== 'both' : !(state.dir === 'to_ps5' ? entry.to_ps5 : entry.to_ps4)) return false
  }
  if (state.tier && entry.to_ps5 !== state.tier && entry.to_ps4 !== state.tier) return false
  if (state.q) {
    const words = state.q.toLocaleLowerCase().split(/\s+/).filter(Boolean)
    if (!words.every(word => haystack.includes(word))) return false
  }
  return true
}
