<script setup lang="ts">
import { TriangleAlert, UserRound, ListTodo, RefreshCcw } from 'lucide'
definePageMeta({ layout: 'admin', auth: { roles: 'admin' } })
const columns = [
  { key: 'id', label: 'ID', mono: true },
  { key: 'psnid', label: 'PSN ID' },
  { key: 'np_communication_id', label: '奖杯组', mono: true },
  { key: 'stage', label: '阶段', mono: true },
  { key: 'error_message', label: '错误' },
  { key: 'created_at', label: '发生时间' },
]
const filters = [
  { key: 'q', label: '关键词' },
  { key: 'psnid', label: 'PSN ID' },
  { key: 'np_communication_id', label: '奖杯组编号' },
  { key: 'stage', label: '失败阶段' },
  { key: 'from', label: '开始时间', type: 'datetime-local' },
  { key: 'to', label: '结束时间', type: 'datetime-local' },
]

// 错误记在谁名下就重新同步谁：站内的用户排进自动同步（停了的也同步一轮），站内没有的先建档。
// 按每分钟 N 个打散，由定时派发按队列余量分批执行。
interface ResyncPreview {
  users: number
  stopped: number
  imports: number
  errors: number
  other_errors: number
  auto_sync_enabled: boolean
}
interface ResyncResult {
  users: number
  scheduled: number
  imports: number
  minutes: number
}
const api = useAdminApi()
const resyncOpen = ref(false)
const preview = ref<ResyncPreview | null>(null)
const result = ref<ResyncResult | null>(null)
const rate = ref(3)
const resyncing = ref(false)
const resyncError = ref<any>(null)
const validRate = computed(() => Number.isInteger(rate.value) && rate.value >= 1 && rate.value <= 60)
const targets = computed(() => (preview.value ? preview.value.users + preview.value.imports : 0))
const estimate = computed(() =>
  preview.value && validRate.value ? duration(Math.ceil(targets.value / rate.value)) : '',
)

function duration(minutes: number): string {
  if (minutes < 60) return `${minutes} 分钟`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} 小时 ${minutes % 60} 分钟`
  return `${Math.floor(hours / 24)} 天 ${hours % 24} 小时`
}

async function openResync() {
  resyncOpen.value = true
  preview.value = null
  result.value = null
  resyncError.value = null
  try {
    preview.value = await api.get<ResyncPreview>('/sync-failures/resync')
  } catch (e) {
    resyncError.value = e
  }
}

async function resync() {
  resyncing.value = true
  resyncError.value = null
  try {
    result.value = await api.write<ResyncResult>('/sync-failures/resync', { rate: rate.value })
  } catch (e) {
    resyncError.value = e
  } finally {
    resyncing.value = false
  }
}
</script>
<template>
  <AdminCollection
    :icon="TriangleAlert"
    title="同步异常"
    description="同步分项错误不一定表示整个队列任务失败。可关联账号和执行记录排查。"
    endpoint="/sync-failures"
    detail-base="/sync-failures"
    :columns="columns"
    :filters="filters"
    ><template #toolbar
      ><button type="button" class="admin-button" @click="openResync"><LucideIcon :icon="RefreshCcw" class="size-3.5" />全部重新同步</button></template
    ><template #detail-actions="{ row }"
      ><div class="flex flex-wrap gap-2">
        <NuxtLink
          v-if="row.psnid"
          :to="'/p/' + encodeURIComponent(row.psnid)"
          class="admin-button"
          ><LucideIcon :icon="UserRound" class="size-3.5" />公开资料</NuxtLink
        ><NuxtLink
          :to="{
            path: '/admin/queues',
            query: { tab: 'history', q: row.psnid || row.np_communication_id },
          }"
          class="admin-button"
          ><LucideIcon :icon="ListTodo" class="size-3.5" />队列记录</NuxtLink
        >
      </div></template
    ></AdminCollection
  >

  <Dialog v-model:open="resyncOpen" title="重新同步留有错误的用户" size="sm">
    <div class="space-y-4 p-5 text-[13px] text-slate-700">
      <p v-if="!preview && !resyncError" class="text-slate-400">正在统计…</p>
      <template v-if="preview && !result">
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="admin-count">{{ targets }} 个用户 · {{ preview.errors }} 条错误</span>
          <span v-if="preview.stopped" class="admin-count">{{ preview.stopped }} 个已停止自动同步，只同步这一轮</span>
          <span v-if="preview.imports" class="admin-count">{{ preview.imports }} 个站内还没有，先建档</span>
          <span v-if="preview.other_errors" class="admin-count">{{ preview.other_errors }} 条不处理（不属于任何用户，或账号已被停用）</span>
        </div>
        <p v-if="!preview.auto_sync_enabled" class="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          自动同步总开关没有打开，站内已有的用户排进去也不会派发。
        </p>
        <div class="space-y-1.5">
          <label for="resync-rate" class="block text-xs font-medium text-slate-700">每分钟排几个</label>
          <div class="flex items-center gap-3">
            <input id="resync-rate" v-model.number="rate" type="number" min="1" max="60" class="admin-input w-24" />
            <span v-if="estimate && targets" class="text-xs text-slate-500">约 {{ estimate }} 排完</span>
          </div>
        </div>
        <p class="text-xs leading-5 text-slate-500">
          按到期时间打散排进自动同步，由定时派发按队列余量分批执行；本来就会更早同步的不推后。站内还没有的按 PSN ID 建档后同步，查无此人、资料私密的跳过。这些用户会无视水位线从零同步，每个游戏都成功后，他们的错误自动删除。
        </p>
      </template>
      <p v-if="result" class="leading-6">
        已排进 {{ result.scheduled }} 个用户<template v-if="result.imports">、{{ result.imports }} 个待建档</template><template v-if="result.users > result.scheduled">，另外 {{ result.users - result.scheduled }} 个本来就会更早同步</template>，约 {{ duration(result.minutes) }}内陆续开始。
      </p>
      <AdminError :error="resyncError" />
    </div>
    <template #footer>
      <div class="flex justify-end gap-2">
        <button type="button" class="admin-button" @click="resyncOpen = false">{{ result ? '完成' : '取消' }}</button>
        <button
          v-if="!result"
          type="button"
          class="admin-button admin-primary"
          :disabled="resyncing || !preview || !targets || !validRate"
          @click="resync"
        >{{ resyncing ? '正在排期…' : '排进自动同步' }}</button>
      </div>
    </template>
  </Dialog>
</template>
