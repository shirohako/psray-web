<script setup lang="ts">
import { BadgeCheck, Eye, EyeOff, Plus, RefreshCw, RotateCcw, Save, Trash2, TriangleAlert, X } from 'lucide'
import type {
  AdminGameSummary,
  AdminSaveTransferDetail,
  AdminSaveTransferLockedField,
  AdminSaveTransferMember,
  AdminSaveTransferStatus,
  AdminSaveTransferTier,
  AdminSaveTransferWarning,
  AdminTrophySet,
} from '~/types/admin'
import { adminDate } from '~/utils/admin'
import {
  SAVE_TRANSFER_FLAG_LABELS,
  SAVE_TRANSFER_NOTE_LOCALES,
  SAVE_TRANSFER_SOURCE_OPTIONS,
  SAVE_TRANSFER_STATUS_OPTIONS,
  SAVE_TRANSFER_SUPPORT_OPTIONS,
  SAVE_TRANSFER_TIER_OPTIONS,
  SAVE_TRANSFER_TONE,
  SAVE_TRANSFER_WARNING_LABELS,
  saveTransferOptionLabel,
  saveTransferRetriggerOnly,
} from '~/utils/adminSaveTransfer'

/**
 * 传档组的编辑器（列表详情抽屉里）：档位、状态、游戏、标题、标记、各语言说明、成员奖杯组，
 * 检测的证据和提醒（可一键采纳建议），以及立即检测。
 *
 * 整份保存带 revision：检测改了档位或成员、或别人先保存了，返回 SAVE_TRANSFER_CONFLICT，要重新载入再改。
 * 改过的状态 / 档位保存后锁定，检测不再动；「解除锁定」交还给检测（只对检测建的条目有意义）。
 * 每周检测只找新游戏，列表里已有的条目不再检测：证据来自入列时或手动「立即检测」。
 * 「需重新触发」数据看不出，完全人工维护：只有这一档的条目检测跳过，混合条目里那个方向不算。
 */
const props = defineProps<{ detail: AdminSaveTransferDetail | null; refresh: () => Promise<void> }>()

const api = useAdminApi()
const busy = ref<'save' | 'patch' | 'detect' | null>(null)
const error = ref<any>(null)
const conflict = ref(false)
const detectReport = ref<any>(null)

type Draft = {
  title: string
  game: { id: number; name: string } | null
  to_ps5: AdminSaveTransferTier | null
  to_ps4: AdminSaveTransferTier | null
  status: AdminSaveTransferStatus
  flags: string[]
  notes: Record<string, string>
  verified: boolean
  /** Active members after saving, by trophy set id. */
  sets: Map<number, { generation: 'ps4' | 'ps5'; name: string; icon_url: string | null; platform: string[] }>
  unlock: AdminSaveTransferLockedField[]
}
const draft = ref<Draft | null>(null)

// AdminCollection shows the clicked list row first (a summary: no members, notes, evidence…)
// and swaps in the full detail once it has loaded. Build the form only from the full detail;
// until then the panel stays empty under the drawer's loading bar.
const loaded = computed(() => Array.isArray(props.detail?.members))

function reset() {
  const d = props.detail
  if (!d || !loaded.value) return void (draft.value = null)
  draft.value = {
    title: d.title ?? '',
    game: d.game,
    to_ps5: d.to_ps5,
    to_ps4: d.to_ps4,
    status: d.status,
    flags: [...d.flags],
    notes: Object.fromEntries(SAVE_TRANSFER_NOTE_LOCALES.map(({ code }) => [code, d.notes[code] ?? ''])),
    verified: d.verified,
    sets: new Map(d.members.filter(m => !m.removed_at && m.trophy_set).map(m => [m.trophy_set_id, {
      generation: m.generation,
      name: m.trophy_set!.name,
      icon_url: m.trophy_set!.icon_url,
      platform: m.trophy_set!.platform,
    }])),
    unlock: [],
  }
  conflict.value = false
}
watch(() => [props.detail?.id, props.detail?.revision, props.detail?.updated_at, loaded.value], reset, { immediate: true })

const detected = computed(() => props.detail?.source === 'detected')
/** Saved tiers, not the draft: what the weekly check sees. */
const manual = computed(() => (props.detail ? saveTransferRetriggerOnly(props.detail) : false))
const original = (field: AdminSaveTransferLockedField) => props.detail?.[field] ?? null
const lockState = (field: AdminSaveTransferLockedField): 'locked' | 'lock' | 'unlock' | 'free' => {
  const d = draft.value!
  if (d.unlock.includes(field)) return 'unlock'
  if (d[field] !== original(field)) return 'lock'
  return props.detail?.locked_fields.includes(field) ? 'locked' : 'free'
}
function unlock(field: AdminSaveTransferLockedField) {
  draft.value!.unlock = [...new Set([...draft.value!.unlock, field])]
}
function cancelUnlock(field: AdminSaveTransferLockedField) {
  draft.value!.unlock = draft.value!.unlock.filter(item => item !== field)
}

// ── Members ──────────────────────────────────────────────────────────────────
const pickerOpen = ref(false)
const memberRows = computed(() => {
  const d = props.detail
  if (!d || !draft.value) return []
  const known = new Map(d.members.map(m => [m.trophy_set_id, m]))
  const rows: { id: number; generation: 'ps4' | 'ps5'; name: string; icon_url: string | null; platform: string[]; member: AdminSaveTransferMember | null; state: 'kept' | 'added' | 'removed' | 'tombstone' }[] = []
  for (const [id, set] of draft.value.sets) {
    const member = known.get(id) ?? null
    rows.push({ id, ...set, member, state: member && !member.removed_at ? 'kept' : 'added' })
  }
  for (const member of d.members) {
    if (draft.value.sets.has(member.trophy_set_id) || !member.trophy_set) continue
    rows.push({
      id: member.trophy_set_id,
      generation: member.generation,
      name: member.trophy_set.name,
      icon_url: member.trophy_set.icon_url,
      platform: member.trophy_set.platform,
      member,
      state: member.removed_at ? 'tombstone' : 'removed',
    })
  }
  return rows.sort((a, b) => (a.generation === b.generation ? (b.member?.trophy_set?.owners ?? 0) - (a.member?.trophy_set?.owners ?? 0) : a.generation === 'ps5' ? -1 : 1))
})
function removeSet(id: number) {
  draft.value!.sets.delete(id)
  draft.value!.sets = new Map(draft.value!.sets)
}
function keepSet(row: { id: number; generation: 'ps4' | 'ps5'; name: string; icon_url: string | null; platform: string[] }) {
  draft.value!.sets = new Map(draft.value!.sets).set(row.id, { generation: row.generation, name: row.name, icon_url: row.icon_url, platform: row.platform })
}
function addSet(set: AdminTrophySet) {
  const generation = set.platform.includes('PS5') ? 'ps5' : set.platform.includes('PS4') ? 'ps4' : null
  if (!generation) {
    error.value = { message: '只能加 PS4 / PS5 奖杯组。' }
    return
  }
  keepSet({ id: set.id, generation, name: set.name, icon_url: set.icon_url, platform: set.platform })
  pickerOpen.value = false
}

const gamePickerOpen = ref(false)
function pickGame(game: AdminGameSummary) {
  draft.value!.game = { id: game.id, name: game.name }
  gamePickerOpen.value = false
}

// ── Warnings ─────────────────────────────────────────────────────────────────
function adopt(warning: AdminSaveTransferWarning) {
  for (const [field, tier] of Object.entries(warning.suggestion ?? {}) as [('to_ps5' | 'to_ps4'), AdminSaveTransferTier][]) {
    draft.value![field] = tier
  }
}
const suggestionText = (warning: AdminSaveTransferWarning) => Object.entries(warning.suggestion ?? {})
  .map(([field, tier]) => `${field === 'to_ps5' ? 'PS4→PS5' : 'PS5→PS4'} ${saveTransferOptionLabel(SAVE_TRANSFER_TIER_OPTIONS, tier)}`)
  .join('，')

// ── Save / quick actions ─────────────────────────────────────────────────────
const dirty = computed(() => {
  const d = props.detail, x = draft.value
  if (!d || !x) return false
  const sets = [...x.sets.keys()].sort().join(',')
  const before = d.members.filter(m => !m.removed_at).map(m => m.trophy_set_id).sort().join(',')
  return x.title !== (d.title ?? '') || x.game?.id !== d.game?.id || x.to_ps5 !== d.to_ps5 || x.to_ps4 !== d.to_ps4
    || x.status !== d.status || x.verified !== d.verified || x.flags.slice().sort().join() !== d.flags.slice().sort().join()
    || SAVE_TRANSFER_NOTE_LOCALES.some(({ code }) => (x.notes[code] ?? '').trim() !== (d.notes[code] ?? '')) || sets !== before || x.unlock.length > 0
})

async function save() {
  const d = props.detail, x = draft.value
  if (!d || !x) return
  busy.value = 'save'
  error.value = null
  try {
    await api.write(`/save-transfers/${d.id}`, {
      revision: d.revision,
      game_id: x.game?.id ?? null,
      title: x.title.trim() || null,
      to_ps5: x.to_ps5,
      to_ps4: x.to_ps4,
      status: x.status,
      flags: x.flags,
      notes: Object.fromEntries(SAVE_TRANSFER_NOTE_LOCALES.map(({ code }) => [code, x.notes[code]?.trim() || null])),
      verified: x.verified,
      trophy_set_ids: [...x.sets.keys()],
      unlock: x.unlock,
    }, 'put')
    await props.refresh()
  } catch (e: any) {
    if (e?.code === 'SAVE_TRANSFER_CONFLICT') conflict.value = true
    else error.value = e
  } finally {
    busy.value = null
  }
}

async function patch(body: { status?: AdminSaveTransferStatus; verified?: boolean }) {
  busy.value = 'patch'
  error.value = null
  try {
    await api.write(`/save-transfers/${props.detail!.id}`, body, 'patch')
    await props.refresh()
  } catch (e) {
    error.value = e
  } finally {
    busy.value = null
  }
}

async function detect() {
  busy.value = 'detect'
  error.value = null
  detectReport.value = null
  try {
    const result = await api.write<{ report: any }>(`/save-transfers/${props.detail!.id}/detect`, {})
    detectReport.value = result.report
    await props.refresh()
  } catch (e) {
    error.value = e
  } finally {
    busy.value = null
  }
}

const percent = (value: number | null | undefined) => (value == null ? '—' : `${(value * 100).toFixed(1)}%`)
</script>

<template>
  <div v-if="detail && draft" class="space-y-5 text-[13px]">
    <!-- Quick actions -->
    <div class="flex flex-wrap items-center gap-2">
      <button type="button" class="admin-button admin-primary" :disabled="!dirty || busy !== null" @click="save">
        <LucideIcon :icon="Save" class="size-3.5" />{{ busy === 'save' ? '正在保存…' : '保存' }}
      </button>
      <button v-if="dirty" type="button" class="admin-button" :disabled="busy !== null" @click="reset"><LucideIcon :icon="RotateCcw" class="size-3.5" />放弃修改</button>
      <span class="mx-1 h-5 w-px bg-slate-200" />
      <button v-if="detail.status !== 'published'" type="button" class="admin-button" :disabled="busy !== null || dirty" @click="patch({ status: 'published' })">
        <LucideIcon :icon="Eye" class="size-3.5" />发布
      </button>
      <button v-if="detail.status !== 'hidden'" type="button" class="admin-button" :disabled="busy !== null || dirty" @click="patch({ status: 'hidden' })">
        <LucideIcon :icon="EyeOff" class="size-3.5" />隐藏
      </button>
      <button
        v-if="!detail.verified"
        type="button"
        class="admin-button"
        :disabled="busy !== null || dirty"
        title="前台卡片的「管理员确认」标识变绿"
        @click="patch({ verified: true })"
      >
        <LucideIcon :icon="BadgeCheck" class="size-3.5 text-emerald-500" />管理员确认
      </button>
      <button v-else type="button" class="admin-button" :disabled="busy !== null || dirty" title="前台标识变回灰色" @click="patch({ verified: false })">
        <LucideIcon :icon="X" class="size-3.5" />取消确认
      </button>
      <button
        type="button"
        class="admin-button"
        :disabled="busy !== null || dirty || detail.status === 'hidden' || manual"
        :title="manual ? '只有「Cross-save」的方向：数据看不出这一档，人工维护，不检测' : '同 save-transfer:detect --entry，遵守锁定。列表里已有的条目每周不检测，要刷新证据（比如改了档位后）点这里'"
        @click="detect"
      >
        <LucideIcon :icon="RefreshCw" class="size-3.5" :class="{ 'animate-spin': busy === 'detect' }" />{{ busy === 'detect' ? '正在检测…' : '立即检测' }}
      </button>
    </div>
    <p v-if="conflict" class="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
      这个条目刚被改过（别人保存了，或检测改了档位 / 成员）。
      <button type="button" class="font-semibold underline" @click="refresh">重新载入</button>后再改。
    </p>
    <AdminError :error="error" />

    <!-- Facts -->
    <dl class="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs sm:grid-cols-3">
      <div><dt class="text-slate-400">来源</dt><dd class="text-slate-700">{{ saveTransferOptionLabel(SAVE_TRANSFER_SOURCE_OPTIONS, detail.source) }}</dd></div>
      <div><dt class="text-slate-400">状态</dt><dd><span class="rounded px-1.5 py-0.5 text-[11px] font-medium" :class="SAVE_TRANSFER_TONE[detail.status]">{{ saveTransferOptionLabel(SAVE_TRANSFER_STATUS_OPTIONS, detail.status) }}</span></dd></div>
      <div><dt class="text-slate-400">传档玩家</dt><dd class="tabular-nums text-slate-700">{{ detail.transfer_players }}</dd></div>
      <div><dt class="text-slate-400">更新时间</dt><dd class="tabular-nums text-slate-700">{{ detail.updated_at ? adminDate(detail.updated_at) : '—' }}</dd></div>
      <div><dt class="text-slate-400">管理员编辑</dt><dd class="tabular-nums text-slate-700">{{ detail.admin_edited_at ? adminDate(detail.admin_edited_at) : '—' }}</dd></div>
      <div><dt class="text-slate-400">revision</dt><dd class="font-mono text-slate-700">{{ detail.revision }}</dd></div>
    </dl>

    <!-- Warnings from the weekly check -->
    <ul v-if="detail.warnings.length" class="space-y-1.5">
      <li v-for="(warning, index) in detail.warnings" :key="index" class="flex flex-wrap items-center gap-2 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
        <LucideIcon :icon="TriangleAlert" class="size-3.5 shrink-0" />
        <span>{{ SAVE_TRANSFER_WARNING_LABELS[warning.code] ?? warning.code }}</span>
        <template v-if="warning.suggestion">
          <span class="text-amber-600">建议：{{ suggestionText(warning) }}</span>
          <button type="button" class="ml-auto font-semibold underline" @click="adopt(warning)">采纳（再保存）</button>
        </template>
      </li>
    </ul>

    <!-- Fields -->
    <section class="space-y-3">
      <h3 class="text-xs font-semibold uppercase tracking-wide text-slate-400">档位与状态</h3>
      <div v-for="field in (['to_ps5', 'to_ps4'] as const)" :key="field" class="flex flex-wrap items-center gap-2">
        <span class="w-20 shrink-0 text-xs text-slate-500">{{ field === 'to_ps5' ? 'PS4 → PS5' : 'PS5 → PS4' }}</span>
        <select v-model="draft[field]" class="admin-input w-36">
          <option :value="null">不行</option>
          <option v-for="option in SAVE_TRANSFER_TIER_OPTIONS" :key="option.value" :value="option.value">{{ option.label }}</option>
        </select>
        <span v-if="detail[`${field}_support`]" class="rounded px-1.5 py-0.5 text-[11px] font-medium" :class="SAVE_TRANSFER_TONE[detail[`${field}_support`]!]">数据：{{ saveTransferOptionLabel(SAVE_TRANSFER_SUPPORT_OPTIONS, detail[`${field}_support`]) }}</span>
        <AdminLockState v-if="detected" :state="lockState(field)" source="自动检测" @restore="unlock(field)" @cancel="cancelUnlock(field)" />
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <span class="w-20 shrink-0 text-xs text-slate-500">状态</span>
        <select v-model="draft.status" class="admin-input w-36">
          <option v-for="option in SAVE_TRANSFER_STATUS_OPTIONS" :key="option.value" :value="option.value">{{ option.label }}</option>
        </select>
        <AdminLockState v-if="detected" :state="lockState('status')" source="自动检测" @restore="unlock('status')" @cancel="cancelUnlock('status')" />
      </div>
      <p class="text-[11px] leading-5 text-slate-400">已发布条目里，接收侧为「秒白」、或「部分跳杯」且数据没有否定的奖杯组，「是不是正常在玩」不评分。「Cross-save」数据看不出，检测不碰这个方向，完全人工维护。</p>
    </section>

    <section class="space-y-3">
      <h3 class="text-xs font-semibold uppercase tracking-wide text-slate-400">显示</h3>
      <label class="block">
        <span class="text-xs text-slate-500">标题（留空则用人数最多的奖杯组名，按查看者语言）</span>
        <input v-model="draft.title" maxlength="255" class="admin-input mt-1" :placeholder="detail.display_title ?? ''" />
      </label>
      <div class="flex flex-wrap items-center gap-2">
        <span class="text-xs text-slate-500">锚定游戏</span>
        <span class="min-w-0 truncate" :class="draft.game ? 'text-slate-900' : 'text-slate-400'">{{ draft.game ? `${draft.game.name} #${draft.game.id}` : '无' }}</span>
        <button type="button" class="admin-link" @click="gamePickerOpen = true">更换</button>
        <button v-if="draft.game" type="button" class="admin-link" @click="draft.game = null"><LucideIcon :icon="X" class="size-3" />取消锚定</button>
      </div>
      <div>
        <span class="text-xs text-slate-500">标记</span>
        <div class="mt-1 flex flex-wrap gap-x-3 gap-y-1.5">
          <label v-for="(label, flag) in SAVE_TRANSFER_FLAG_LABELS" :key="flag" class="inline-flex items-center gap-1.5 text-xs text-slate-700">
            <input v-model="draft.flags" type="checkbox" :value="flag" class="size-3.5 rounded border-slate-300" />{{ label }}
          </label>
        </div>
      </div>
      <div class="space-y-2">
        <span class="text-xs text-slate-500">说明（前台按查看者语言显示；繁中缺省用简中，其他语言缺省用英文）</span>
        <label v-for="locale in SAVE_TRANSFER_NOTE_LOCALES" :key="locale.code" class="flex items-start gap-2">
          <span class="mt-1.5 w-16 shrink-0 text-[11px] text-slate-400">{{ locale.label }}</span>
          <textarea v-model="draft.notes[locale.code]" rows="2" maxlength="2000" class="admin-input min-h-0" />
        </label>
      </div>
      <label class="inline-flex items-center gap-1.5 text-xs text-slate-700">
        <input v-model="draft.verified" type="checkbox" class="size-3.5 rounded border-slate-300" />
        <LucideIcon :icon="BadgeCheck" class="size-3.5 text-emerald-500" />管理员确认（前台标识为绿色，没确认为灰色）
      </label>
    </section>

    <!-- Members -->
    <section class="space-y-2">
      <div class="flex items-center justify-between">
        <h3 class="text-xs font-semibold uppercase tracking-wide text-slate-400">奖杯组</h3>
        <button type="button" class="admin-link" @click="pickerOpen = true"><LucideIcon :icon="Plus" class="size-3" />添加</button>
      </div>
      <ul class="divide-y divide-slate-100 rounded-md border border-slate-200">
        <li v-for="row in memberRows" :key="row.id" class="flex items-center gap-2.5 px-2.5 py-2" :class="{ 'opacity-50': row.state === 'removed' || row.state === 'tombstone' }">
          <span class="w-8 shrink-0 rounded bg-slate-900 text-center text-[10px] font-bold leading-4 text-white">{{ row.generation.toUpperCase() }}</span>
          <AdminCdnImage v-if="row.icon_url" :src="row.icon_url" class="h-8 w-14 shrink-0 rounded object-contain" />
          <span class="min-w-0 flex-1">
            <NuxtLink :to="`/admin/trophy-sets?q=%23${row.id}`" class="block truncate font-medium text-slate-900 hover:underline">{{ row.name }}</NuxtLink>
            <span class="flex flex-wrap gap-x-2 text-[11px] text-slate-400">
              <span>#{{ row.id }}</span>
              <span v-if="row.member?.trophy_set">{{ row.member.trophy_set.owners.toLocaleString() }} 人 · 白金 {{ row.member.trophy_set.platinum_achievers.toLocaleString() }}</span>
              <span v-if="row.member">{{ row.member.origin === 'auto' ? '检测加入' : '手动' }}</span>
              <span v-if="row.member?.excluded" class="text-cyan-700">Play Check 不评分</span>
              <span v-if="row.member?.play_model">模型 {{ row.member.play_model.status }}{{ row.member.play_model.current ? '' : '（旧版）' }} · 大爆发 {{ percent(row.member.play_model.burst_rate) }}</span>
              <span v-if="row.member?.evidence?.cross">两代玩家 {{ row.member.evidence.cross }} · 传档 {{ row.member.evidence.transfer }}</span>
              <span v-if="row.state === 'added'" class="text-emerald-600">保存后加入</span>
              <span v-if="row.state === 'removed'" class="text-red-600">保存后移除{{ row.member?.origin === 'auto' ? '（检测不再加回）' : '' }}</span>
              <span v-if="row.state === 'tombstone'">已移除，检测不会加回</span>
            </span>
          </span>
          <button v-if="row.state === 'kept' || row.state === 'added'" type="button" class="admin-link" title="移除" @click="removeSet(row.id)"><LucideIcon :icon="Trash2" class="size-3.5" /></button>
          <button v-else type="button" class="admin-link" @click="keepSet(row)">加回</button>
        </li>
        <li v-if="!memberRows.length" class="px-3 py-4 text-center text-xs text-slate-400">没有奖杯组</li>
      </ul>
    </section>

    <!-- Evidence -->
    <section v-if="detail.evidence" class="space-y-2">
      <h3 class="text-xs font-semibold uppercase tracking-wide text-slate-400">检测证据<span v-if="detail.scanned_at" class="ml-1.5 font-normal normal-case tracking-normal">{{ adminDate(detail.scanned_at) }}</span></h3>
      <table class="w-full text-left text-xs">
        <thead class="text-[11px] text-slate-400">
          <tr><th class="py-1 font-normal">方向</th><th class="font-normal">支持度</th><th class="font-normal">两代玩家</th><th class="font-normal">传档</th><th class="font-normal">白金一起弹</th><th class="font-normal">比例</th><th class="font-normal">对照组</th><th class="font-normal">间隔中位</th></tr>
        </thead>
        <tbody class="tabular-nums text-slate-700">
          <tr v-for="key in (['to_ps5', 'to_ps4'] as const)" :key="key" class="border-t border-slate-100">
            <td class="py-1.5">{{ key === 'to_ps5' ? 'PS4→PS5' : 'PS5→PS4' }}</td>
            <td>
              <span v-if="detail.evidence[key].support" class="rounded px-1.5 py-0.5 text-[11px] font-medium" :class="SAVE_TRANSFER_TONE[detail.evidence[key].support!]">{{ saveTransferOptionLabel(SAVE_TRANSFER_SUPPORT_OPTIONS, detail.evidence[key].support) }}</span>
              <span v-else class="text-slate-400">不检测</span>
            </td>
            <td>{{ detail.evidence[key].cross }}</td>
            <td>{{ detail.evidence[key].transfer }}</td>
            <td>{{ detail.evidence[key].instant }}</td>
            <td>{{ percent(detail.evidence[key].rate) }}</td>
            <td>{{ percent(detail.evidence[key].control_rate) }} <span class="text-slate-400">n={{ detail.evidence[key].control }}</span></td>
            <td>{{ detail.evidence[key].gap_median_hours == null ? '—' : `${detail.evidence[key].gap_median_hours} h` }}</td>
          </tr>
        </tbody>
      </table>
      <p class="text-[11px] leading-5 text-slate-400">两代玩家：接收侧白金、另一代也有进度的玩家（抽样后按比例还原）。传档：其中先玩另一代、接收侧 60 秒内成片解锁的。对照组：只玩接收侧的白金玩家里成片解锁的比例。</p>
    </section>
    <pre v-if="detectReport" class="max-h-48 overflow-auto rounded-md bg-slate-50 p-2 text-[11px] text-slate-600">{{ JSON.stringify(detectReport, null, 2) }}</pre>

    <AdminTrophySetPicker v-model:open="pickerOpen" title="添加奖杯组" action-label="添加" @pick="addSet" />
    <AdminGamePicker v-model:open="gamePickerOpen" title="锚定游戏" confirm-label="选择" @pick="pickGame" />
  </div>
</template>
