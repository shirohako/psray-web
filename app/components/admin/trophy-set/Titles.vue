<script setup lang="ts">
import { CircleCheck, Lock, RotateCcw } from 'lucide'
import type { AdminTrophySetDetail, AdminTrophySetTitlesResult } from '~/types/admin'
import { adminLanguageName, adminSetLabel } from '~/utils/adminTrophySet'
import {
  isCjkLanguage,
  mergeTitleDraft,
  stripTrophyWording,
  titleChanged,
  titleChanges,
  titleDifferences,
  titleDraft,
  titleRows,
  type TitleDraft,
  type TitleRow,
} from '~/utils/adminTrophyTitles'

/**
 * 「全部标题」: the set's title in every language on one screen, saved in one
 * request, to the game's other sets ticked below as well. Filling and removing
 * 「Trophies」 only change the inputs. Only edited languages are sent; another
 * set skips the ones it has no official title in
 * (docs/api/admin/trophy-sets/titles.md).
 *
 * The page owns the save button: it reads `dirty` / `canSave` and calls
 * `save()` / `discard()` through a template ref.
 */
const props = defineProps<{
  detail: AdminTrophySetDetail
  /** The language the page has loaded; the saved detail comes back in it. */
  language: string
}>()
const emit = defineEmits<{ saved: [result: AdminTrophySetTitlesResult] }>()

const api = useAdminApi()
const rows = computed(() => titleRows(props.detail))
const draft = ref<TitleDraft>(titleDraft(rows.value))
// Saving, a refresh or another card reloads the rows; keep what is still being typed.
watch(rows, (next, before) => {
  draft.value = mergeTitleDraft(before, draft.value, next)
}, { flush: 'sync' })

const changedRows = computed(() => rows.value.filter(row => titleChanged(row, draft.value)))
const empty = (row: TitleRow) => !(draft.value[row.code] ?? '').trim()

// ── The game's other sets ───────────────────────────────────────────────────
const gameSets = computed(() => (props.detail.titles?.game_sets ?? []).map(set => ({ ...set, differences: titleDifferences(rows.value, set) })))
const targets = ref<number[]>([])
// Those with the same titles are ticked from the start. After saving, the ticks stay as they are.
watch(() => gameSets.value.map(set => set.id).join(), () => {
  targets.value = gameSets.value.filter(set => set.differences === 0).map(set => set.id)
}, { immediate: true })

// ── Filling ─────────────────────────────────────────────────────────────────
const fillText = ref(stripTrophyWording(rows.value[0]?.name ?? ''))
const nonCjk = computed(() => rows.value.filter(row => !isCjkLanguage(row.language)))
function fill(into: readonly TitleRow[]) {
  const text = fillText.value.trim()
  if (text) draft.value = { ...draft.value, ...Object.fromEntries(into.map(row => [row.code, text])) }
}
const stripped = computed(() => Object.fromEntries(rows.value.map(row => [row.code, stripTrophyWording(draft.value[row.code] ?? '')])))
const strippable = computed(() => rows.value.filter(row => stripped.value[row.code] !== (draft.value[row.code] ?? '').trim()).length)
function strip() {
  draft.value = { ...draft.value, ...stripped.value }
}

// ── Save ────────────────────────────────────────────────────────────────────
const dirty = computed(() => changedRows.value.length > 0)
const saving = ref(false)
const canSave = computed(() => dirty.value && !saving.value && !changedRows.value.some(empty))
const result = ref<AdminTrophySetTitlesResult | null>(null)
const skipped = computed(() => (result.value?.sets ?? []).filter(set => set.skipped.length)
  .map(set => `#${set.id} 没有${set.skipped.map(code => adminLanguageName(code)).join('、')}，已跳过`))

async function save() {
  if (!canSave.value) return
  saving.value = true
  try {
    const next = await api.write<AdminTrophySetTitlesResult>(`/trophy-sets/${props.detail.id}/titles`, {
      titles: titleChanges(rows.value, draft.value, targets.value.length > 0),
      trophy_set_ids: targets.value,
      language: props.language || null,
    }, 'put')
    draft.value = titleDraft(rows.value)
    result.value = next
    emit('saved', next)
  } finally {
    saving.value = false
  }
}
function discard() {
  draft.value = titleDraft(rows.value)
}
const changed = computed(() => changedRows.value.length)
const targetCount = computed(() => targets.value.length)
defineExpose({ changed, targetCount, dirty, canSave, save, discard })
</script>

<template>
  <div>
    <div class="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50/70 px-4 py-3">
      <label for="title-fill" class="text-[13px] font-medium text-slate-700">填到各语言</label>
      <input id="title-fill" v-model="fillText" maxlength="255" class="admin-input w-full sm:w-64" @keydown.enter.prevent="fill(nonCjk)" />
      <button type="button" class="admin-button" :disabled="!fillText.trim() || !nonCjk.length" @click="fill(nonCjk)">填到中日韩以外（{{ nonCjk.length }}）</button>
      <button type="button" class="admin-button" :disabled="!fillText.trim()" @click="fill(rows)">填到全部（{{ rows.length }}）</button>
      <button type="button" class="admin-button sm:ml-auto" :disabled="!strippable" title="去掉各语言标题里的 Trophies、Trophy Set、Trophäen、奖杯 等字样" @click="strip">去掉 Trophies 等后缀<template v-if="strippable">（{{ strippable }}）</template></button>
    </div>

    <p v-if="result && !dirty" class="flex flex-wrap items-center gap-2 border-b border-slate-100 px-4 py-2.5 text-xs text-emerald-700" role="status">
      <LucideIcon :icon="CircleCheck" class="size-3.5" />已保存
      <span v-if="result.saved" class="rounded-full bg-amber-50 px-2 py-px font-semibold text-amber-700">{{ result.saved }} 个标题</span>
      <span v-if="result.reverted" class="rounded-full bg-slate-100 px-2 py-px font-semibold text-slate-600">{{ result.reverted }} 个恢复跟随 PSN</span>
      <span v-if="result.sets.length > 1" class="rounded-full bg-slate-100 px-2 py-px font-semibold text-slate-600">{{ result.sets.length }} 套奖杯组</span>
      <span v-for="line in skipped" :key="line" class="text-slate-500">{{ line }}</span>
    </p>

    <div class="hidden grid-cols-[9.5rem_minmax(0,1fr)_minmax(0,1.25fr)_6.5rem] gap-3 border-b border-slate-100 px-4 py-2 text-[11px] font-semibold text-slate-500 md:grid">
      <span>语言</span><span>PSN 原文</span><span>标题</span><span />
    </div>
    <ul>
      <li v-for="row in rows" :key="row.code" class="grid items-center gap-x-3 gap-y-1.5 border-b border-slate-100 px-4 py-2 md:grid-cols-[9.5rem_minmax(0,1fr)_minmax(0,1.25fr)_6.5rem]">
        <label :for="`title-${row.code || 'default'}`" class="flex items-center gap-1.5 text-[13px] text-slate-700">
          {{ row.label }}
          <span v-if="row.isDefault" class="admin-count">默认</span>
          <span v-if="row.manual" class="rounded-full border border-dashed border-violet-200 bg-violet-50 px-1.5 text-[11px] font-semibold text-violet-700">非官方</span>
        </label>
        <span class="min-w-0 break-words text-xs text-slate-500">{{ row.manual ? '—' : row.psn || '（空）' }}</span>
        <input
          :id="`title-${row.code || 'default'}`"
          v-model="draft[row.code]"
          maxlength="255"
          class="admin-input"
          :class="titleChanged(row, draft) ? (empty(row) ? 'border-red-300' : 'border-amber-200 bg-amber-50') : ''"
          :aria-invalid="titleChanged(row, draft) && empty(row)"
        />
        <span class="flex items-center gap-2">
          <LucideIcon v-if="row.overridden" :icon="Lock" class="size-3 text-amber-600" role="img" aria-label="已人工修改" />
          <button v-if="row.psn && (draft[row.code] ?? '').trim() !== row.psn.trim()" type="button" class="admin-link" title="改回 PSN 的标题，之后跟随 PSN 更新" @click="draft[row.code] = row.psn">
            <LucideIcon :icon="RotateCcw" class="size-3" />恢复 PSN
          </button>
        </span>
      </li>
    </ul>

    <fieldset v-if="gameSets.length" class="px-4 py-3">
      <legend class="sr-only">同时保存到同游戏的其他奖杯组</legend>
      <p class="mb-2 text-xs text-slate-500">
        <span class="font-medium text-slate-700">同时保存到同游戏的其他奖杯组</span>：只写入这次改了的语言，没有的语言跳过。标题和本组完全一样的已自动勾选。
      </p>
      <div class="flex flex-wrap gap-2">
        <label v-for="set in gameSets" :key="set.id" class="flex cursor-pointer items-center gap-2 rounded-md border border-slate-200 px-2.5 py-1.5 text-[13px] text-slate-900 transition-colors hover:border-slate-400" :title="`${set.name}（${set.np_communication_id}）`">
          <input v-model="targets" type="checkbox" :value="set.id" class="size-3.5" />
          <AdminCdnImage :src="set.icon_url" class="size-5 shrink-0" />
          <span>{{ adminSetLabel(set) }}</span>
          <span v-if="set.differences === null" class="text-[11px] text-amber-700">没有相同的语言</span>
          <span v-else-if="set.differences" class="max-w-56 truncate text-[11px] text-amber-700">{{ set.differences }} 个语言不同 · {{ set.name }}</span>
        </label>
      </div>
    </fieldset>
  </div>
</template>
