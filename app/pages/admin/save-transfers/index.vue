<script setup lang="ts">
import { ArrowRightLeft, BadgeCheck, Plus, TriangleAlert } from 'lucide'
import type { AdminFilter, AdminGameSummary, AdminSaveTransferDetail } from '~/types/admin'
import { adminDate } from '~/utils/admin'
import {
  SAVE_TRANSFER_DIRECTION_OPTIONS,
  SAVE_TRANSFER_SORT_OPTIONS,
  SAVE_TRANSFER_SOURCE_OPTIONS,
  SAVE_TRANSFER_STATUS_OPTIONS,
  SAVE_TRANSFER_SUPPORT_OPTIONS,
  SAVE_TRANSFER_TIER_OPTIONS,
  SAVE_TRANSFER_TONE,
  saveTransferOptionLabel,
} from '~/utils/adminSaveTransfer'

/**
 * 传档秒白：前台 /tools/save-transfer 的名单，也是「是不是正常在玩」排除哪些奖杯组的唯一来源。
 * 每周的 save-transfer:detect 把新发现的秒白游戏自动加进来，已有的条目不再检测；部分跳杯、需重新触发由管理员加。
 * 这里改过的档位和状态会锁定，检测不再动。
 */
definePageMeta({ layout: 'admin', auth: { roles: 'admin' } })

const columns = [
  { key: 'id', label: 'ID', mono: true },
  { key: 'title', label: '游戏' },
  { key: 'tiers', label: '档位' },
  { key: 'status', label: '状态' },
  { key: 'verified', label: '确认' },
  { key: 'support', label: '数据' },
  { key: 'popularity', label: '人气' },
  { key: 'updated_at', label: '更新时间' },
]
const filters: AdminFilter[] = [
  { key: 'q', label: '标题 / 游戏 / 奖杯组 / NPWR / #ID' },
  { key: 'status', label: '状态', options: SAVE_TRANSFER_STATUS_OPTIONS },
  { key: 'source', label: '来源', options: SAVE_TRANSFER_SOURCE_OPTIONS },
  { key: 'direction', label: '方向', options: SAVE_TRANSFER_DIRECTION_OPTIONS },
  { key: 'tier', label: '档位', options: SAVE_TRANSFER_TIER_OPTIONS },
  { key: 'support', label: '数据支持', options: SAVE_TRANSFER_SUPPORT_OPTIONS },
  { key: 'verified', label: '管理员确认', options: [{ value: '0', label: '未确认' }, { value: '1', label: '已确认' }] },
  { key: 'has_warnings', label: '提醒', options: [{ value: '1', label: '有提醒' }, { value: '0', label: '无提醒' }] },
  { key: 'sort', label: '排序', options: SAVE_TRANSFER_SORT_OPTIONS },
]

// New entry: a game (its unclaimed PS4 / PS5 lists come along) or just a title.
const api = useAdminApi()
const createOpen = ref(false)
const pickerOpen = ref(false)
const createGame = ref<AdminGameSummary | null>(null)
const createTitle = ref('')
const creating = ref(false)
const createError = ref<any>(null)
function openCreate() {
  createGame.value = null
  createTitle.value = ''
  createError.value = null
  createOpen.value = true
}
async function create() {
  if (!createGame.value && !createTitle.value.trim()) return
  creating.value = true
  createError.value = null
  try {
    const entry = await api.write<AdminSaveTransferDetail>('/save-transfers', {
      game_id: createGame.value?.id ?? null,
      title: createTitle.value.trim() || null,
      status: 'candidate',
    })
    createOpen.value = false
    await navigateTo({ query: { q: `#${entry.id}` } })
  } catch (e) {
    createError.value = e
  } finally {
    creating.value = false
  }
}
</script>

<template>
  <AdminCollection
    :icon="ArrowRightLeft"
    title="传档秒白"
    description="能跨世代传存档、奖杯自动解锁的游戏：前台 /tools/save-transfer 的名单，也决定「是不是正常在玩」不评分哪些奖杯组（已发布、接收侧为秒白或部分跳杯的）。每周 save-transfer:detect 发现新的能传档的游戏，自动加进列表（未经管理员确认）；列表里已有的不再检测，只补新出现的奖杯组，要重测点「立即检测」。这里改过的状态和档位会锁定。「Cross-save」数据看不出，完全人工维护。"
    endpoint="/save-transfers"
    detail-base="/save-transfers"
    :columns="columns"
    :filters="filters"
    hide-detail-data
    ><template #toolbar
      ><button type="button" class="admin-button" @click="openCreate"><LucideIcon :icon="Plus" class="size-3.5" />新建</button></template
    ><template #cell-title="{ row }"
      ><span class="flex min-w-64 max-w-lg items-center gap-2.5"
        ><AdminCdnImage v-if="row.icon_url" :src="row.icon_url" class="h-8 w-14 shrink-0 rounded object-contain" /><span v-else class="h-8 w-14 shrink-0 rounded bg-slate-100" /><span class="min-w-0 flex-1"
          ><span class="flex min-w-0 items-center gap-1 font-medium text-slate-900"
            ><span class="truncate">{{ row.display_title ?? '（无标题）' }}</span
            ><LucideIcon v-if="row.warnings.length" :icon="TriangleAlert" class="size-3.5 shrink-0 text-amber-500" /></span
          ><span class="flex min-w-0 items-center gap-1.5 whitespace-nowrap text-[11px] text-slate-500"
            ><span class="shrink-0">{{ saveTransferOptionLabel(SAVE_TRANSFER_SOURCE_OPTIONS, row.source) }}</span
            ><span class="shrink-0">· PS4 {{ row.set_counts.ps4 }} / PS5 {{ row.set_counts.ps5 }}</span
            ><span v-if="row.locked_fields.length" class="shrink-0">· 已锁定 {{ row.locked_fields.length }}</span
            ><span v-if="row.game" class="min-w-0 truncate">· {{ row.game.name }}</span></span
          ></span
        ></span
      ></template
    ><template #cell-tiers="{ row }"
      ><span class="flex flex-col gap-1 whitespace-nowrap text-[11px]"
        ><span v-for="key in (['to_ps5', 'to_ps4'] as const)" :key="key" class="flex items-center gap-1"
          ><span class="w-14 text-slate-400">{{ key === 'to_ps5' ? 'PS4→PS5' : 'PS5→PS4' }}</span
          ><span v-if="row[key]" class="rounded px-1.5 py-0.5 font-medium" :class="SAVE_TRANSFER_TONE[row[key]]">{{ saveTransferOptionLabel(SAVE_TRANSFER_TIER_OPTIONS, row[key]) }}</span
          ><span v-else class="text-slate-300">—</span></span
        ></span
      ></template
    ><template #cell-status="{ row }"
      ><span class="rounded px-1.5 py-0.5 text-[11px] font-medium" :class="SAVE_TRANSFER_TONE[row.status]">{{ saveTransferOptionLabel(SAVE_TRANSFER_STATUS_OPTIONS, row.status) }}</span></template
    ><template #cell-verified="{ row }"
      ><span
        class="inline-flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-medium"
        :class="row.verified ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-400'"
        ><LucideIcon :icon="BadgeCheck" class="size-3" />{{ row.verified ? '已确认' : '未确认' }}</span
      ></template
    ><template #cell-support="{ row }"
      ><span class="flex flex-col gap-1 whitespace-nowrap text-[11px]"
        ><span v-for="key in (['to_ps5_support', 'to_ps4_support'] as const)" :key="key"
          ><span v-if="row[key] && row[key] !== 'insufficient'" class="rounded px-1.5 py-0.5 font-medium" :class="SAVE_TRANSFER_TONE[row[key]]">{{ key === 'to_ps5_support' ? '→PS5' : '→PS4' }} {{ saveTransferOptionLabel(SAVE_TRANSFER_SUPPORT_OPTIONS, row[key]) }}</span></span
        ><span v-if="row.transfer_players" class="tabular-nums text-slate-400">{{ row.transfer_players }} 人传档</span></span
      ></template
    ><template #cell-popularity="{ row }"
      ><span class="tabular-nums text-slate-600">{{ row.popularity.toLocaleString() }}</span></template
    ><template #cell-updated_at="{ row }"
      ><span class="whitespace-nowrap tabular-nums text-slate-600">{{ row.updated_at ? adminDate(row.updated_at) : '—' }}</span></template
    ><template #detail-actions="{ detail, refresh }"
      ><AdminSaveTransferPanel :detail="detail" :refresh="refresh" /></template
  ></AdminCollection>

  <Dialog v-model:open="createOpen" title="新建传档组" size="sm">
    <form id="save-transfer-create" class="space-y-3 p-5" @submit.prevent="create">
      <div>
        <span class="block text-xs font-medium text-slate-700">游戏</span>
        <div class="mt-1 flex items-center gap-2">
          <span class="min-w-0 flex-1 truncate text-[13px]" :class="createGame ? 'text-slate-900' : 'text-slate-400'">{{ createGame ? `${createGame.name} #${createGame.id}` : '未选择' }}</span>
          <button type="button" class="admin-button" @click="pickerOpen = true">{{ createGame ? '更换' : '选择游戏' }}</button>
        </div>
        <p class="mt-1 text-xs text-slate-500">会把这个游戏下还没被别的传档组占用的 PS4 / PS5 奖杯组都加进来，之后在详情里增减。</p>
      </div>
      <div>
        <label for="save-transfer-create-title" class="block text-xs font-medium text-slate-700">标题（可选）</label>
        <input id="save-transfer-create-title" v-model="createTitle" maxlength="255" class="admin-input mt-1" placeholder="不填则用奖杯组名" />
      </div>
      <p class="text-xs text-slate-500">新建的条目是「待确认」，设好档位和奖杯组后再发布。</p>
      <AdminError :error="createError" />
    </form>
    <template #footer>
      <div class="flex justify-end gap-2">
        <button type="button" class="admin-button" @click="createOpen = false">取消</button>
        <button type="submit" form="save-transfer-create" class="admin-button admin-primary" :disabled="creating || (!createGame && !createTitle.trim())">
          {{ creating ? '正在创建…' : '创建' }}
        </button>
      </div>
    </template>
  </Dialog>
  <AdminGamePicker v-model:open="pickerOpen" title="选择游戏" confirm-label="选择" @pick="game => { createGame = game; pickerOpen = false }" />
</template>
