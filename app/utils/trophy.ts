import type { DefinedTrophies, Rarity, TrophySetRef, TrophyType } from '~/services/trophies'

/**
 * Framework-free helpers for the trophy-set page and its components.
 * Files under `app/utils/` are auto-imported by Nuxt, so call e.g.
 * `rarityMeta(r)` or `langLabel(code)` from any component without importing.
 *
 * Trophy-tier display (dot/label/text colours) reuses `trophyKinds` from
 * `utils/profile.ts`; this file only adds trophy-detail-specific bits.
 */

/** Total trophies across all four tiers. */
export const totalDefined = (d: DefinedTrophies) =>
  d.bronze + d.silver + d.gold + d.platinum

/**
 * localStorage key of a user's unsent tip draft for a trophy: the composer
 * saves drafts under it, and deleting the tip clears it.
 */
export const tipDraftKey = (userId: number, trophyId: number | string) =>
  `trophy-tip-draft:${userId}:${trophyId}`

/**
 * Tier accent colour (text class) for a trophy icon/badge. Matches the dot
 * palette in `trophyKinds` (platinum→cyan, gold→amber, silver→slate, bronze→orange).
 */
const TIER_TEXT: Record<TrophyType, string> = {
  platinum: 'text-cyan-500',
  gold: 'text-amber-500',
  silver: 'text-slate-400',
  bronze: 'text-orange-500',
}
export const trophyTierColor = (t: TrophyType) => TIER_TEXT[t]

/**
 * Fewer than 5% of PSN players have earned it: the same cut the API uses for a
 * set's `difficult_trophy_count`. These trophies get the animated rare frame.
 */
export const isRareTrophy = (t: { psn_earned_rate: number | string }) => {
  const rate = Number(t.psn_earned_rate)
  return Number.isFinite(rate) && rate < 5
}

/** Rarity label (translated at read time) + a soft pill colour scheme and its text colour alone. */
const RARITY: Record<Rarity, { labelKey: string; pill: string; text: string }> = {
  COMMON: { labelKey: 'trophy.rarity.common', pill: 'bg-slate-100 text-slate-600', text: 'text-slate-600' },
  UNCOMMON: { labelKey: 'trophy.rarity.uncommon', pill: 'bg-emerald-50 text-emerald-600', text: 'text-emerald-600' },
  RARE: { labelKey: 'trophy.rarity.rare', pill: 'bg-sky-50 text-sky-600', text: 'text-sky-600' },
  'VERY RARE': { labelKey: 'trophy.rarity.veryRare', pill: 'bg-violet-50 text-violet-600', text: 'text-violet-600' },
  'ULTRA RARE': { labelKey: 'trophy.rarity.ultraRare', pill: 'bg-amber-50 text-amber-600', text: 'text-amber-600' },
}
/** Falls back to the raw rarity string in a neutral pill when it's unknown. */
export const rarityMeta = (r: Rarity) => {
  const meta = RARITY[r]
  return meta
    ? { label: tr(meta.labelKey), pill: meta.pill, text: meta.text }
    : { label: r, pill: 'bg-slate-100 text-slate-600', text: 'text-slate-600' }
}

/** The rarity tiers from rarest to most common, with the key each has in the API's per-tier counts. */
export const RARITY_TIERS = [
  { key: 'ultra_rare', rarity: 'ULTRA RARE' },
  { key: 'very_rare', rarity: 'VERY RARE' },
  { key: 'rare', rarity: 'RARE' },
  { key: 'uncommon', rarity: 'UNCOMMON' },
  { key: 'common', rarity: 'COMMON' },
] as const satisfies readonly { key: string; rarity: Rarity }[]

/** Earned trophies per rarity tier, keyed as in `RARITY_TIERS`. */
export type RarityCounts = Record<(typeof RARITY_TIERS)[number]['key'], number>

/**
 * Human-readable language name from a BCP-47 code, in the active UI language —
 * e.g. `zh-Hant` reads as "Traditional Chinese" to an English visitor and
 * `繁体字中国語` to a Japanese one. Built per call: a module-scoped
 * `DisplayNames` would pin one
 * request's locale for every later request.
 */
export function langLabel(code: string): string {
  try {
    return new Intl.DisplayNames([currentLocale()], { type: 'language' }).of(code) ?? code
  } catch {
    return code
  }
}

/**
 * Short handle for another set in the same stack: its id plus the raw region
 * code, as the similar-set chips show it — `#25119 · AS`, or just `#25119`
 * when PSN gives no region.
 */
export function stackSetLabel(ref: Pick<TrophySetRef, 'id' | 'region'>): string {
  return ref.region ? `#${ref.id} · ${ref.region}` : `#${ref.id}`
}

/**
 * English display names for PSN's trophy localization languages (the 25 codes
 * PSN ships trophy text in). Doubles as the catalogue for the global
 * trophy-language preference — see {@link TROPHY_LANGUAGE_CODES}.
 */
const LANG_NAME_EN: Record<string, string> = {
  'cs-CZ': 'Czech',
  'da-DK': 'Danish',
  'de-DE': 'German',
  'el-GR': 'Greek',
  'en-GB': 'English (UK)',
  'en-US': 'English (US)',
  'es-419': 'Spanish (Latin America)',
  'es-ES': 'Spanish',
  'fi-FI': 'Finnish',
  'fr-FR': 'French',
  'hu-HU': 'Hungarian',
  'it-IT': 'Italian',
  'ja-JP': 'Japanese',
  'ko-KR': 'Korean',
  'nb-NO': 'Norwegian',
  'nl-NL': 'Dutch',
  'pl-PL': 'Polish',
  'pt-BR': 'Portuguese (Brazil)',
  'pt-PT': 'Portuguese',
  'ru-RU': 'Russian',
  'sv-SE': 'Swedish',
  'th-TH': 'Thai',
  'tr-TR': 'Turkish',
  'zh-Hans': 'Chinese (Simplified)',
  'zh-Hant': 'Chinese (Traditional)',
}

/** Selectable trophy-language codes, ordered by English name (for preferences). */
export const TROPHY_LANGUAGE_CODES = Object.keys(LANG_NAME_EN)
  .sort((a, b) => LANG_NAME_EN[a]!.localeCompare(LANG_NAME_EN[b]!))

/**
 * English language name for a PSN language code, e.g. `zh-Hant → Chinese
 * (Traditional)`. Falls back to `Intl.DisplayNames`, then the raw code.
 */
export function langNameEn(code: string): string {
  if (LANG_NAME_EN[code]) return LANG_NAME_EN[code]
  try {
    return new Intl.DisplayNames(['en'], { type: 'language' }).of(code) ?? code
  } catch {
    return code
  }
}
