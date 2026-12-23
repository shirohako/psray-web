import type { AdminTitleGameSet, AdminTrophySetDetail } from '~/types/admin'
import { adminLanguageName } from '~/utils/adminTrophySet'

/**
 * The 「全部标题」 tab of the trophy-set editor: the title in every language on
 * one screen, saved in one request together with the other sets of the game
 * that are ticked (docs/api/admin/trophy-sets/titles.md). Framework-free so it
 * can be unit-tested.
 */

export interface TitleRow {
  /** The API's code: `''` is the default language. */
  code: string
  /** The PSN language; `null` when the default language is unknown. */
  language: string | null
  label: string
  isDefault: boolean
  /** A manual (unofficial) translation's title: there is no PSN title to go back to. */
  manual: boolean
  name: string
  /** PSN's title; `null` for manual translations. */
  psn: string | null
  overridden: boolean
}

/** Official languages (default first), then the manual translations that can still be edited here. */
export function titleRows(detail: AdminTrophySetDetail): TitleRow[] {
  return [
    ...(detail.titles?.languages ?? []).map(l => ({
      code: l.language_code,
      language: l.psn_language,
      label: adminLanguageName(l.psn_language),
      isDefault: l.is_default,
      manual: false,
      name: l.name ?? '',
      psn: l.upstream_name ?? '',
      overridden: l.overridden,
    })),
    ...(detail.manual_translations ?? []).filter(t => !t.taken_over && t.applies !== false).map(t => ({
      code: t.language_code,
      language: t.language_code,
      label: adminLanguageName(t.language_code),
      isDefault: false,
      manual: true,
      name: t.name,
      psn: null,
      overridden: false,
    })),
  ]
}

export type TitleDraft = Record<string, string>
export const titleDraft = (rows: readonly TitleRow[]): TitleDraft => Object.fromEntries(rows.map(row => [row.code, row.name]))

/** Reloaded rows under what has been typed: only fields still differing from their old saved value are kept. */
export function mergeTitleDraft(before: readonly TitleRow[], draft: TitleDraft, after: readonly TitleRow[]): TitleDraft {
  const old = titleDraft(before)
  return Object.fromEntries(after.map(({ code, name }) => [code, code in old && draft[code] !== old[code] ? draft[code]! : name]))
}

export const titleChanged = (row: TitleRow, draft: TitleDraft) => (draft[row.code] ?? '').trim() !== row.name.trim()

/**
 * `titles` of the request: the edited languages only. `null` hands a title back
 * to PSN, but would do so with each set's own PSN title; when other sets are
 * saved too the title itself is sent (the API still treats it as a hand-back
 * for the sets where it equals PSN's).
 */
export function titleChanges(rows: readonly TitleRow[], draft: TitleDraft, withOtherSets: boolean) {
  return rows.filter(row => titleChanged(row, draft)).map((row) => {
    const name = (draft[row.code] ?? '').trim()
    return { language_code: row.code || null, name: !withOtherSets && row.psn !== null && name === row.psn.trim() ? null : name }
  })
}

/** Chinese, Japanese and Korean titles are usually translated, so filling skips them unless asked. */
export const isCjkLanguage = (language: string | null) => /^(?:zh|ja|ko)\b/.test(language ?? '')

/**
 * How many of the languages both sets have carry a different saved title; `null`
 * when they share none. Sets with 0 are ticked from the start: they are the same
 * game's other versions with the very titles being edited.
 */
export function titleDifferences(rows: readonly TitleRow[], set: AdminTitleGameSet): number | null {
  const shared = rows.filter(row => !row.manual && row.language && row.language in set.titles)
  if (!shared.length) return null
  return shared.filter(row => (set.titles[row.language!] ?? '').trim() !== row.name.trim()).length
}

// ── Trophy wording ──────────────────────────────────────────────────────────

/** The trophy words PSN titles use, per language family. Singulars only where a game's own name would hardly have them. */
const TROPHY = [
  'trophies', 'trophys', 'trophyt', 'trophäen?', 'troph[ée]es?', 'trofe[oi]s?', 'troféus?', 'trofe[eé]ën', 'trofe[eé]', 'trof[æe]er(?:ne)?', 'trofæ(?:et)?',
  'troféer', 'troféen?', 'trofé', 'trofeet', 'trofej[eí]', 'trofe(?:a|um|ów)', 'trófeák', 'trofeele', 'kupa(?:ları|lar| seti)',
  'трофе[ийяе][вй]?', 'приз(?:ы|ов)', 'τρόπαια', 'جوائز', '(?:เซต)?ถ้วยรางวัล(?:ทั้งหมด)?',
].join('|')
/** 「set / pack / collection」 around the trophy word. */
const SET = [
  'sets?', 'pack', 'pa(?:ket|quete|cote)', 'pacchetto', 'collection', 'colecci[óo]n', 'cole[çc][ãa]o', 'collezione', 'sammlung', 'conjunto', 'ensemble', 'jeu', 'gama', 's[ée]rie', 'liste', 'satz',
  'zestaw', 'sada', 'sbírka', 'setul', 'набор', 'комплект', 'коллекция', 'مجموعة',
].join('|')
const ARTICLE = "(?:los|las|i|les|os|die|the)"
/** What joins a leading wording to the game's name. */
const JOINER = "(?:(?:of|for|för|para|für|von|van|zu|de|di|da|do|del|du|des|dla|din|z gry|gry|игры|для|pour|per)\\s+|d['’]\\s*)"

const LATIN_WORDING = [
  String.raw`(?:bas[ei]s?[ -])?trophy[ -]?(?:s[eæ]t(?:ti)?|pack|list|collection)`,
  String.raw`(?:bas[ei]?s?[ -])?(?:${TROPHY})[ -]?(?:${SET}|s[eæ]tt?|ss?ett|sats|uppsättning)`,
  String.raw`(?:${SET})(?: (?:de|di|des|de los))? (?:${TROPHY})`,
  TROPHY,
].join('|')
const LATIN_SUFFIX = new RegExp(String.raw`(?:[\s\-–—:：]+|(?<=[»“”"』」》]))(?:${LATIN_WORDING}|trophy)\.?$`, 'iu')
const PREFIX = new RegExp(String.raw`^(?:${ARTICLE} )?(?:${LATIN_WORDING})(?:[\s\-–—:：]+${JOINER}?|(?=[«„“"『「《(]))`, 'iu')
const CJK_WORDING = '(?:トロフィー(?: ?(?:セット|パック|リスト|コレクション))?|트로피(?:들| ?(?:세트|팩|컬렉션))?|(?:奖杯|獎盃|獎杯|奖盃)(?:套装|套裝|组合?|組合?|集|包)?)'
const CJK_SUFFIX = new RegExp(String.raw`\s*の?\s*${CJK_WORDING}(?:です)?$`, 'u')
const CJK_PREFIX = new RegExp(String.raw`^${CJK_WORDING}(?:[\s:：]+|(?=[《「『“]))`, 'u')
const SEPARATOR = String.raw`[\s\-–—:：·・|]+`
const EDGES = new RegExp(String.raw`^${SEPARATOR}|${SEPARATOR}$`, 'gu')
const QUOTES: readonly [string, string][] = [['《', '》'], ['「', '」'], ['『', '』'], ['„', '“'], ['„', '”'], ['“', '”'], ['«', '»'], ['"', '"'], ['(', ')']]

/**
 * A title without its 「Trophies / Trophy Set / 奖杯」 wording, in any PSN language:
 * `Warparty Trophies → Warparty`, `Trofeos de Moss → Moss`, `《Moss》獎盃 → Moss`.
 * Only a suggestion for the editor; a title made of nothing else is left alone.
 */
export function stripTrophyWording(title: string): string {
  const original = title.trim()
  let text = original.replace(CJK_SUFFIX, '').replace(LATIN_SUFFIX, '')
  if (text === original) text = original.replace(CJK_PREFIX, '').replace(PREFIX, '')
  if (text === original) return original
  text = text.replace(EDGES, '')
  for (const [open, close] of QUOTES) {
    const inner = text.slice(open.length, -close.length)
    if (text.length > 2 && text.startsWith(open) && text.endsWith(close) && !inner.includes(open) && !inner.includes(close)) text = inner.trim()
  }
  return text || original
}
