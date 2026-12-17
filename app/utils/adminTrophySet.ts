import type {
  AdminManualTarget,
  AdminManualTranslation,
  AdminOverrideField,
  AdminOverrideTarget,
  AdminStackOtherReason,
  AdminStackSet,
  AdminTrophySetDetail,
  AdminTrophySetOverride,
  AdminTrophySetRef,
  AdminTrophySetStack,
} from '~/types/admin'
import { TROPHY_LANGUAGE_CODES } from '~/utils/trophy'

/**
 * The trophy-set editor's draft: every editable text (and icon) of one
 * language, keyed `target:id:field`. Saving sends only what differs from what
 * was loaded; the API keeps those values on top of PSN data and puts them
 * back after every sync (docs/api/admin/trophy-sets). Untouched fields keep
 * following PSN. Framework-free so it can be unit-tested.
 */

export const TROPHY_SET_GAME_FILTERS = [
  { value: 'linked', label: '已关联游戏' },
  { value: 'unlinked', label: '未关联游戏' },
  { value: 'manual', label: '人工指定' },
]

/** Dot colour per trophy type. */
export const TROPHY_TYPE_DOT: Record<string, string> = {
  platinum: 'bg-cyan-400',
  gold: 'bg-amber-400',
  silver: 'bg-slate-400',
  bronze: 'bg-orange-400',
}
export const TROPHY_TYPE_LABEL: Record<string, string> = {
  platinum: '白金',
  gold: '金',
  silver: '银',
  bronze: '铜',
}

export type TextKey = `${AdminOverrideTarget}:${number}:${AdminOverrideField}`
export const textKey = (target: AdminOverrideTarget, id: number, field: AdminOverrideField): TextKey => `${target}:${id}:${field}`

/** Every editable value shown for one language, as loaded (texts already include manual edits). */
export function textsFromDetail(detail: AdminTrophySetDetail): Record<TextKey, string> {
  const isDefault = !detail.language
  const texts: Record<string, string> = {
    [textKey('set', 0, 'name')]: detail.name ?? '',
    [textKey('set', 0, 'detail')]: detail.detail ?? '',
  }
  if (isDefault) texts[textKey('set', 0, 'icon_url')] = detail.icon_url ?? ''
  for (const group of detail.groups ?? []) {
    // Other languages can lack a group's translation; there is nothing to edit then.
    if (group.name === null && !isDefault) continue
    texts[textKey('group', group.id, 'name')] = group.name ?? ''
    texts[textKey('group', group.id, 'detail')] = group.detail ?? ''
    if (isDefault) texts[textKey('group', group.id, 'icon_url')] = group.icon_url ?? ''
  }
  for (const trophy of detail.trophies ?? []) {
    if (trophy.name === null && !isDefault) continue
    texts[textKey('trophy', trophy.id, 'name')] = trophy.name ?? ''
    texts[textKey('trophy', trophy.id, 'detail')] = trophy.detail ?? ''
    if (isDefault) texts[textKey('trophy', trophy.id, 'icon_url')] = trophy.icon_url ?? ''
  }
  return texts as Record<TextKey, string>
}

/** The override behind a field in this language, if any (icons are always the default language). */
export function overrideFor(detail: AdminTrophySetDetail, key: TextKey): AdminTrophySetOverride | undefined {
  const [target, id, field] = key.split(':') as [AdminOverrideTarget, string, AdminOverrideField]
  const language = field === 'icon_url' ? '' : (detail.language ?? '')
  return detail.overrides?.find(o => o.target === target && o.target_id === Number(id) && o.field === field && o.language_code === language)
}

/** What PSN has for a field: the override's upstream value, or the loaded value when nobody changed it. */
export function psnValue(detail: AdminTrophySetDetail, saved: Record<TextKey, string>, key: TextKey): string {
  const override = overrideFor(detail, key)
  return override ? (override.upstream_value ?? '') : (saved[key] ?? '')
}

/**
 * Body of `PUT /admin/trophy-sets/{id}/overrides`: one change per edited field.
 * A field set back to PSN's value is sent as `null` (restore PSN).
 */
export function overrideChanges(detail: AdminTrophySetDetail, saved: Record<TextKey, string>, draft: Record<TextKey, string>) {
  const language = detail.language ?? ''
  return (Object.keys(draft) as TextKey[])
    .filter(key => draft[key] !== saved[key])
    .map((key) => {
      const [target, id, field] = key.split(':') as [AdminOverrideTarget, string, AdminOverrideField]
      const value = (draft[key] ?? '').trim()
      const backToPsn = !!overrideFor(detail, key) && value === psnValue(detail, saved, key).trim()
      return {
        target,
        ...(target === 'set' ? {} : { target_id: Number(id) }),
        field,
        ...(field === 'icon_url' || !language ? {} : { language_code: language }),
        value: backToPsn ? null : value,
      }
    })
}

export type FieldState = 'locked' | 'lock' | 'unlock' | 'free'

/**
 * Where a field stands: `locked` = a manual value PSN no longer overwrites, `lock` = edited and
 * will be kept after saving, `unlock` = set back to PSN and handed back on save, `free` = follows PSN.
 */
export function fieldState(detail: AdminTrophySetDetail, saved: Record<TextKey, string>, draft: Record<TextKey, string>, key: TextKey): FieldState {
  const changed = draft[key] !== saved[key]
  if (overrideFor(detail, key)) {
    return changed && (draft[key] ?? '').trim() === psnValue(detail, saved, key).trim() ? 'unlock' : 'locked'
  }
  return changed ? 'lock' : 'free'
}

/** One state for several fields shown together (a trophy row): pending changes first, then saved edits. */
export function combinedState(states: readonly FieldState[]): FieldState {
  for (const state of ['lock', 'unlock', 'locked'] as const) if (states.includes(state)) return state
  return 'free'
}

/** Names that can't be saved empty. */
export function emptyNames(draft: Record<TextKey, string>): TextKey[] {
  return (Object.keys(draft) as TextKey[]).filter(key => key.endsWith(':name') && !(draft[key] ?? '').trim())
}

/** Overrides per language tab, for the badges (icons count towards the default language). */
export function overrideCounts(overrides: readonly AdminTrophySetOverride[]): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const override of overrides) {
    const language = override.field === 'icon_url' ? '' : override.language_code
    counts[language] = (counts[language] ?? 0) + 1
  }
  return counts
}

/**
 * Short labels for what has been changed by hand, for the drawer: the set's own
 * title / description / icon by name, other texts counted per language, other
 * icons counted together. `''` languages are the default language.
 */
export function overrideSummary(overrides: readonly AdminTrophySetOverride[]): string[] {
  const labels: string[] = []
  const own = (field: AdminOverrideField) => overrides.some(o => o.target === 'set' && o.field === field && o.language_code === '')
  if (own('name')) labels.push('标题')
  if (own('detail')) labels.push('描述')
  if (own('icon_url')) labels.push('图标')

  const perLanguage = new Map<string, number>()
  let icons = 0
  for (const o of overrides) {
    if (o.target === 'set' && o.language_code === '') continue
    if (o.field === 'icon_url') icons++
    else perLanguage.set(o.language_code, (perLanguage.get(o.language_code) ?? 0) + 1)
  }
  for (const [language, count] of [...perLanguage].sort(([a], [b]) => a.localeCompare(b))) {
    labels.push(`${language ? adminLanguageName(language) : '默认语言'} ${count} 项`)
  }
  if (icons) labels.push(`分组 / 奖杯图标 ${icons} 个`)
  return labels
}

/**
 * Short Chinese names for PSN's languages: a region only where PSN has more
 * than one variant of the language (`fr-CA → 法语（加拿大）`, but `de-DE → 德语`).
 */
const ADMIN_LANGUAGE_NAMES: Record<string, string> = {
  'ja-JP': '日语',
  'en-US': '英语（美）',
  'en-GB': '英语（英）',
  'zh-Hans': '简体中文',
  'zh-Hant': '繁体中文',
  'ko-KR': '韩语',
  'fr-FR': '法语',
  'fr-CA': '法语（加拿大）',
  'es-ES': '西班牙语',
  'es-419': '西班牙语（拉美）',
  'de-DE': '德语',
  'it-IT': '意大利语',
  'ru-RU': '俄语',
  'nl-NL': '荷兰语',
  'pt-PT': '葡萄牙语',
  'pt-BR': '葡萄牙语（巴西）',
  'fi-FI': '芬兰语',
  'sv-SE': '瑞典语',
  'da-DK': '丹麦语',
  'nb-NO': '挪威语',
  'pl-PL': '波兰语',
  'tr-TR': '土耳其语',
  'ar-AE': '阿拉伯语',
  'cs-CZ': '捷克语',
  'hu-HU': '匈牙利语',
  'el-GR': '希腊语',
  'ro-RO': '罗马尼亚语',
  'th-TH': '泰语',
}

/** A PSN language code in Chinese for the admin, e.g. `zh-Hant → 繁体中文`; the raw code when unknown. */
export function adminLanguageName(code: string | null | undefined): string {
  if (!code) return '默认语言'
  if (ADMIN_LANGUAGE_NAMES[code]) return ADMIN_LANGUAGE_NAMES[code]
  try {
    return new Intl.DisplayNames(['zh-Hans'], { type: 'language' }).of(code) ?? code
  } catch {
    return code
  }
}

/**
 * An icon URL the API accepts: `https://` and at most 255 characters (the
 * `icon_url` column).
 */
export const isValidIconUrl = (value: string) => /^https:\/\/\S+$/.test(value.trim()) && value.trim().length <= 255

// ── Region & edition tags (trophy_set.region) ───────────────────────────────

export interface RegionTag {
  code: string
  label: string
  hint?: string
  kind: 'region' | 'edition'
  /** Flags drawn for a region: one country (or the EU), or two stacked for North America. The Asia store and editions draw their own SVG. */
  flags?: string[]
}

/**
 * The only values a trophy set's region tag can take: PSN store regions and
 * editions. Mirrors App\Support\TrophySetRegion (docs/api/admin/trophy-sets/region.md);
 * change both together.
 */
export const TROPHY_SET_REGIONS: readonly RegionTag[] = [
  { code: 'NA', label: '北美', kind: 'region', flags: ['us', 'ca'] },
  { code: 'EU', label: '欧洲', kind: 'region', flags: ['eu'] },
  { code: 'JP', label: '日本', kind: 'region', flags: ['jp'] },
  { code: 'AS', label: '亚洲', hint: '港台、东南亚', kind: 'region' },
  { code: 'KR', label: '韩国', kind: 'region', flags: ['kr'] },
  { code: 'CN', label: '中国大陆', hint: '国行', kind: 'region', flags: ['cn'] },
  { code: 'HK', label: '香港', kind: 'region', flags: ['hk'] },
  { code: 'TW', label: '台湾', kind: 'region', flags: ['tw'] },
  { code: 'DE', label: '德国', kind: 'region', flags: ['de'] },
  { code: 'AU', label: '澳大利亚', kind: 'region', flags: ['au'] },
  { code: 'NZ', label: '新西兰', kind: 'region', flags: ['nz'] },
  { code: 'RU', label: '俄罗斯', kind: 'region', flags: ['ru'] },
  { code: 'BR', label: '巴西', kind: 'region', flags: ['br'] },
  { code: 'ES', label: '西班牙', kind: 'region', flags: ['es'] },
  { code: 'SA', label: '沙特阿拉伯', kind: 'region', flags: ['sa'] },
  { code: 'P', label: '实体版', hint: '光盘 / 卡带', kind: 'edition' },
  { code: 'D', label: '数字版', hint: '商店下载', kind: 'edition' },
  { code: 'ORIG', label: '原版', hint: '区别于重制、新版', kind: 'edition' },
  { code: 'BDL', label: '合集版', hint: '合集 / 同捆', kind: 'edition' },
]

export const regionTag = (code: string) => TROPHY_SET_REGIONS.find(tag => tag.code === code)

/** `"AS,JP,D"` → `['AS', 'JP', 'D']`; `[]` when unset. */
export function parseRegion(value: string | null | undefined): string[] {
  return (value ?? '').split(',').map(code => code.trim()).filter(Boolean)
}

/**
 * Codes in the order the API stores them: regions alphabetically, then editions
 * in catalogue order (`['D', 'JP', 'AS']` → `['AS', 'JP', 'D']`). Unknown codes and
 * duplicates are dropped.
 */
export function sortRegion(codes: readonly string[]): string[] {
  const known = TROPHY_SET_REGIONS.filter(tag => codes.includes(tag.code))
  return [
    ...known.filter(tag => tag.kind === 'region').map(tag => tag.code).sort(),
    ...known.filter(tag => tag.kind === 'edition').map(tag => tag.code),
  ]
}

/** The stored string for a set of codes, as the front pages show it; `null` when empty. */
export const formatRegion = (codes: readonly string[]) => sortRegion(codes).join(',') || null

// ── Manual (unofficial) translations ────────────────────────────────────────

/**
 * Draft of a manual translation, keyed like the override draft
 * (`target:id:field`): the set title plus every group's and trophy's name and
 * description, '' where nothing is translated yet. `detail` is the
 * default-language detail, whose groups and trophies are the originals.
 */
export function manualTexts(detail: AdminTrophySetDetail, translation: AdminManualTranslation | null): Record<TextKey, string> {
  const texts: Record<string, string> = { [textKey('set', 0, 'name')]: translation?.name ?? '' }
  const groups = new Map((translation?.groups ?? []).map(row => [row.id, row]))
  const trophies = new Map((translation?.trophies ?? []).map(row => [row.id, row]))
  for (const group of detail.groups ?? []) {
    texts[textKey('group', group.id, 'name')] = groups.get(group.id)?.name ?? ''
    texts[textKey('group', group.id, 'detail')] = groups.get(group.id)?.detail ?? ''
  }
  for (const trophy of detail.trophies ?? []) {
    texts[textKey('trophy', trophy.id, 'name')] = trophies.get(trophy.id)?.name ?? ''
    texts[textKey('trophy', trophy.id, 'detail')] = trophies.get(trophy.id)?.detail ?? ''
  }
  return texts as Record<TextKey, string>
}

/**
 * Body of `PUT /trophy-sets/{id}/manual-translations/{language}`: the title and
 * the entries that have a name, plus the sets ticked to use it when `targets`
 * is given (left out, the API keeps the ticks as they are).
 */
export function manualPayload(detail: AdminTrophySetDetail, draft: Record<TextKey, string>, targets?: readonly number[]) {
  const row = (target: 'group' | 'trophy', id: number) => ({
    id,
    name: (draft[textKey(target, id, 'name')] ?? '').trim(),
    detail: (draft[textKey(target, id, 'detail')] ?? '').trim() || null,
  })
  return {
    name: (draft[textKey('set', 0, 'name')] ?? '').trim(),
    groups: (detail.groups ?? []).map(group => row('group', group.id)).filter(r => r.name),
    trophies: (detail.trophies ?? []).map(trophy => row('trophy', trophy.id)).filter(r => r.name),
    ...(targets ? { targets: [...new Set(targets)].sort((a, b) => a - b) } : {}),
  }
}

/** Title, groups and trophies with a name, out of all of them (as the API counts). */
export function manualProgress(detail: AdminTrophySetDetail, draft: Record<TextKey, string>) {
  const keys = [
    textKey('set', 0, 'name'),
    ...(detail.groups ?? []).map(group => textKey('group', group.id, 'name')),
    ...(detail.trophies ?? []).map(trophy => textKey('trophy', trophy.id, 'name')),
  ]
  return { translated: keys.filter(key => (draft[key] ?? '').trim()).length, total: keys.length }
}

/** Name fields that block saving: an empty title, or a description without a name. */
export function manualProblems(draft: Record<TextKey, string>): TextKey[] {
  return (Object.keys(draft) as TextKey[]).filter((key) => {
    if (!key.endsWith(':name') || (draft[key] ?? '').trim()) return false
    return key === textKey('set', 0, 'name') || !!(draft[key.replace(/:name$/, ':detail') as TextKey] ?? '').trim()
  })
}

/** Languages offered first when adding a translation. */
const COMMON_LANGUAGES = ['zh-Hans', 'zh-Hant', 'en-US', 'ja-JP', 'ko-KR']

/**
 * Where a language stands for 「添加翻译」:
 * - `official`: this set has it from PSN (the default language included);
 * - `manual`: this set already uses a manual translation in it (opens that tab);
 * - `stack_official`: a set in the stack has it from PSN, and the front pages
 *   already show that one here (`set` says which);
 * - `stack_manual`: a set in the stack hosts a manual translation in it; edit it
 *   there and tick this set (`set`);
 * - `free`: can be added.
 */
export type ManualLanguageState = 'official' | 'manual' | 'stack_official' | 'stack_manual' | 'free'

/**
 * What the 「添加翻译」 picker offers: every PSN trophy language, common ones
 * first, each with its {@link ManualLanguageState}. Only `free` ones can be
 * created; `manual` ones open their tab instead.
 */
export function manualLanguageOptions(detail: AdminTrophySetDetail) {
  const official = new Set((detail.languages ?? []).map(l => l.psn_language ?? l.language_code).filter(Boolean))
  if (detail.default_language) official.add(detail.default_language)
  const manual = new Set((detail.manual_translations ?? []).map(t => t.language_code))
  const members = detail.stack?.members ?? []
  const codes = [...COMMON_LANGUAGES, ...TROPHY_LANGUAGE_CODES.filter(code => !COMMON_LANGUAGES.includes(code))]
  return codes.map((code) => {
    const option = (state: ManualLanguageState, set: AdminStackSet | null = null) => ({ code, label: adminLanguageName(code), state, set })
    if (official.has(code)) return option('official')
    if (manual.has(code)) return option('manual')
    const officialIn = members.find(m => m.default_language === code || m.official_languages.includes(code))
    if (officialIn) return option('stack_official', officialIn)
    const manualIn = members.find(m => m.manual_languages.includes(code))
    if (manualIn) return option('stack_manual', manualIn)
    return option('free')
  })
}

/** `#25119 · PS5 · AS`: a set's id, platforms and region, as stack-related admin views name it. */
export function adminSetLabel(set: AdminTrophySetRef): string {
  return [`#${set.id}`, set.platform.join('/'), set.region].filter(Boolean).join(' · ')
}

/**
 * The sets a manual translation can be ticked for, with whether the tick can
 * change and why not:
 * - the host is always ticked;
 * - a set using another manual translation in this language from the stack
 *   can't be ticked;
 * - a set no longer in the host's stack (a stale tick) can only be unticked.
 */
export function manualTargetOptions(targets: readonly AdminManualTarget[]) {
  return targets.map((target) => {
    const locked = target.is_host || (!target.checked && (target.blocked !== null || !target.in_stack))
    const note = target.is_host
      ? '托管在这套，总是使用'
      : target.blocked === 'other_manual' && !target.checked
        ? '已在用镜像版本的另一份同语言人工翻译'
        : !target.in_stack
            ? '已不是镜像版本，勾选暂不生效'
            : null
    return { ...target, locked, note }
  })
}

/** The ticked set ids, as loaded. */
export const checkedTargets = (targets: readonly AdminManualTarget[]) => targets.filter(t => t.checked || t.is_host).map(t => t.id)

/** Whether two sets of ids differ (order ignored). */
export function idsDiffer(a: readonly number[], b: readonly number[]): boolean {
  const left = new Set(a)
  const right = new Set(b)
  return left.size !== right.size || [...left].some(id => !right.has(id))
}

/** Why a set of the same game is not in the stack. */
export const STACK_OTHER_REASON: Record<AdminStackOtherReason, string> = {
  structure: '奖杯构成不同',
  excluded: '对方已移出镜像版本',
  pending: '奖杯构成还没计算',
  same: '构成相同，但本组已排除',
}

/** One line for the stack's state: 镜像版本 N 套 / 已排除 / 未关联游戏 / 待计算. */
export function stackStatusLabel(stack: AdminTrophySetStack): string {
  switch (stack.status) {
    case 'ok': return stack.members.length ? `镜像版本共 ${stack.members.length + 1} 套` : '没有镜像版本'
    case 'excluded': return '已移出镜像版本'
    case 'no_game': return '没关联游戏，不参与镜像版本判断'
    case 'pending': return '奖杯构成还没计算'
  }
}
