import { describe, expect, it } from 'vitest'
import type { AdminTitleGameSet, AdminTrophySetDetail } from '~/types/admin'
import { isCjkLanguage, mergeTitleDraft, stripTrophyWording, titleChanges, titleDifferences, titleDraft, titleRows } from '~/utils/adminTrophyTitles'

const detail = {
  titles: {
    languages: [
      { language_code: '', psn_language: 'en-US', is_default: true, name: 'Moss', upstream_name: 'Moss Trophies', overridden: true },
      { language_code: 'de-DE', psn_language: 'de-DE', is_default: false, name: 'Moss-Trophäen', upstream_name: 'Moss-Trophäen', overridden: false },
    ],
    game_sets: [],
  },
  manual_translations: [
    { language_code: 'zh-Hans', name: '莫斯', taken_over: false, applies: true },
    { language_code: 'ko-KR', name: '모스', taken_over: true, applies: true },
    { language_code: 'ja-JP', name: 'モス', taken_over: false, applies: false },
  ],
} as unknown as AdminTrophySetDetail
const rows = titleRows(detail)

describe('titles tab', () => {
  it('lists official languages and the manual translations that can be edited', () => {
    expect(rows.map(r => [r.code, r.label, r.manual, r.psn])).toEqual([
      ['', '英语（美）', false, 'Moss Trophies'], ['de-DE', '德语', false, 'Moss-Trophäen'], ['zh-Hans', '简体中文', true, null],
    ])
  })

  it('sends only edited languages, handing back to PSN only when no other set is saved', () => {
    const draft = { '': ' Moss Trophies ', 'de-DE': 'Moss-Trophäen ', 'zh-Hans': '苔藓' }
    expect(titleChanges(rows, draft, false)).toEqual([{ language_code: null, name: null }, { language_code: 'zh-Hans', name: '苔藓' }])
    expect(titleChanges(rows, draft, true)[0]).toEqual({ language_code: null, name: 'Moss Trophies' })
  })

  it('keeps what is being typed when the rows reload', () => {
    const after = rows.map(r => ({ ...r, name: `${r.name}!` }))
    expect(mergeTitleDraft(rows, { ...titleDraft(rows), 'de-DE': 'Typed' }, after)).toEqual({ '': 'Moss!', 'de-DE': 'Typed', 'zh-Hans': '莫斯!' })
  })

  it('compares another set by real language, not by its default', () => {
    const set = (titles: Record<string, string>) => ({ titles } as unknown as AdminTitleGameSet)
    expect(titleDifferences(rows, set({ 'ja-JP': 'モス', 'en-US': 'Moss' }))).toBe(0)
    expect(titleDifferences(rows, set({ 'en-US': 'Moss Trophies', 'de-DE': 'Moss-Trophäen' }))).toBe(1)
    expect(titleDifferences(rows, set({ 'ja-JP': 'モス' }))).toBeNull()
  })

  it('knows the languages filling skips', () => {
    expect(['zh-Hant', 'ja-JP', 'ko-KR', 'de-DE', 'ru-RU', null].map(isCjkLanguage)).toEqual([true, true, true, false, false, false])
  })
})

describe('stripTrophyWording', () => {
  // Real PSN titles, with what the admins turned them into.
  it.each([
    ['Warparty Trophies', 'Warparty'],
    ['MathLand Trophy Set', 'MathLand'],
    ['Sacralith-Trophäenset', 'Sacralith'],
    ['Trophäen für First Class Trouble', 'First Class Trouble'],
    ['Trofeos de Battlefield 3™', 'Battlefield 3™'],
    ['Trophées du Slayaway Camp', 'Slayaway Camp'],
    ['Ensemble de trophées Mulaka', 'Mulaka'],
    ['Pacote de Troféus GYLT', 'GYLT'],
    ['Trofea gry „4 wygrywa”', '4 wygrywa'],
    ['Набор трофеев Hawked', 'Hawked'],
    ['مجموعة جوائز Bubsy 4D', 'Bubsy 4D'],
    ['Bubsy 4D トロフィーセット', 'Bubsy 4D'],
    ['雪降る、恋文のとき・トロフィーです', '雪降る、恋文のとき'],
    ['Slave Zero X 트로피 세트', 'Slave Zero X'],
    ['《莫斯》獎盃', '莫斯'],
    ['奖杯 Pirates VR', 'Pirates VR'],
  ])('%s → %s', (title, expected) => expect(stripTrophyWording(title)).toBe(expected))

  it.each(['Trophies', '奖杯', 'Moss', 'Atrophy', 'Trophy Hunter 2', 'Moss: Book II', '《三国志》英杰传'])('leaves %s alone', title => expect(stripTrophyWording(title)).toBe(title))
})
