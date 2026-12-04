<script setup lang="ts">
import { Search, X } from 'lucide'
import type { AdminPsnError, AdminPsnErrorChart, AdminPsnErrorKind, AdminPsnErrorListMeta } from '~/types/admin'

/**
 * "PSN 错误记录" on the admin PSN page: every bridge request that was not a clean
 * 200 (API: GET /admin/psn/errors and /errors/chart, from psn_error_log, kept 14 days).
 *
 * The range, search and kind buttons scope what is below them; the kind buttons
 * double as the chart's legend and carry each kind's count. Clicking a column
 * narrows the list to that bucket. While anything reloads the chart and list keep
 * their last render, dimmed. `refreshKey` changing (the page's refresh button)
 * loads both again.
 */
const props = defineProps<{ refreshKey: number }>()
const api = useAdminApi()

const range = ref<PsnErrorRange>('48h')
const kind = ref<AdminPsnErrorKind | null>(null)
const search = ref('')
const q = ref('')
const bucket = ref<number | null>(null)
const page = ref(1)
const PER_PAGE = 50

const chart = ref<AdminPsnErrorChart | null>(null)
const chartBusy = ref(false)
const chartError = ref<unknown>(null)
const rows = ref<AdminPsnError[]>([])
const meta = ref<AdminPsnErrorListMeta | null>(null)
const listBusy = ref(false)
const listError = ref<unknown>(null)

// A slower answer to an older request must not overwrite a newer one.
let chartRequest = 0
let listRequest = 0

async function loadChart() {
  const ticket = ++chartRequest
  chartBusy.value = true
  chartError.value = null
  try {
    const result = await api.get<AdminPsnErrorChart>('/psn/errors/chart', { range: range.value })
    if (ticket === chartRequest) chart.value = result
  } catch (e) {
    if (ticket === chartRequest) chartError.value = e
  } finally {
    if (ticket === chartRequest) chartBusy.value = false
  }
}

const selectedBucket = computed(() => (bucket.value === null ? null : chart.value?.buckets[bucket.value] ?? null))

async function loadList() {
  const ticket = ++listRequest
  listBusy.value = true
  listError.value = null
  const selected = selectedBucket.value
  try {
    const result = await api.list<AdminPsnError>('/psn/errors', {
      range: range.value,
      kind: kind.value ?? undefined,
      q: q.value || undefined,
      // The bucket's end is the next one's start: stop a millisecond before it.
      from: selected?.from,
      to: selected ? new Date(Date.parse(selected.to) - 1).toISOString() : undefined,
      page: page.value,
      per_page: PER_PAGE,
    })
    if (ticket !== listRequest) return
    rows.value = result.data ?? []
    meta.value = (result.meta as unknown as AdminPsnErrorListMeta) ?? null
  } catch (e) {
    if (ticket === listRequest) listError.value = e
  } finally {
    if (ticket === listRequest) listBusy.value = false
  }
}

function reloadList() {
  if (page.value !== 1) page.value = 1 // the page watcher loads
  else void loadList()
}

watch(range, () => {
  bucket.value = null
  void loadChart()
  reloadList()
})
watch([kind, q, bucket], reloadList)
watch(page, () => void loadList())
watch(() => props.refreshKey, () => {
  void loadChart()
  void loadList()
})

let searchTimer: ReturnType<typeof setTimeout> | undefined
watch(search, (value) => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => { q.value = value.trim().slice(0, 200) }, 300)
})
onBeforeUnmount(() => clearTimeout(searchTimer))

onMounted(() => {
  void loadChart()
  void loadList()
})

const counts = computed(() => meta.value?.kinds ?? null)
const totalPages = computed(() => meta.value?.last_page ?? 1)

const bucketText = computed(() => {
  const selected = selectedBucket.value
  if (!selected) return ''
  const sameDay = new Date(selected.from).toDateString() === new Date(selected.to).toDateString()
  return `${psnErrorTime(selected.from)} – ${psnErrorTime(selected.to, !sameDay)}`
})
</script>

<template>
  <section class="admin-panel overflow-hidden">
    <header class="admin-panel-head flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <h2 class="admin-panel-title">PSN 错误记录</h2>
      <span class="text-[11px] text-slate-400">bridge 每个不是干净 200 的请求一条 · 每分钟拉取 · 保留 14 天</span>
    </header>

    <div class="space-y-3 p-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="inline-flex gap-0.5 rounded-lg bg-slate-100 p-0.5" role="group" aria-label="时段">
          <button
            v-for="option in PSN_ERROR_RANGES"
            :key="option.value"
            type="button"
            class="h-7 rounded-md px-3 text-xs font-medium transition"
            :class="range === option.value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'"
            :aria-pressed="range === option.value"
            @click="range = option.value"
          >
            {{ option.label }}
          </button>
        </div>
        <label class="relative w-full sm:w-72">
          <span class="sr-only">搜索接口、对象、请求号或说明</span>
          <LucideIcon :icon="Search" class="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
          <input v-model="search" type="search" class="admin-input pl-8" placeholder="接口 / 对象 / 请求号 / 说明" maxlength="200">
        </label>
      </div>

      <!-- The legend, and the list's kind filter, with each kind's count for the range, bar and search. -->
      <AdminPsnErrorKindFilter v-model="kind" :counts="counts" />

      <AdminError :error="chartError" />
      <AdminPsnErrorChart
        v-if="chart"
        :chart="chart"
        :selected="bucket"
        :kind="kind"
        :busy="chartBusy"
        @select="bucket = $event"
      />
      <div v-else-if="chartBusy" class="h-48 animate-pulse rounded-md bg-slate-50" aria-hidden="true" />

      <p v-if="selectedBucket" class="flex flex-wrap items-center gap-2 text-xs text-slate-600">
        列表只看 <span class="font-semibold text-slate-900">{{ bucketText }}</span>
        <button type="button" class="admin-link" @click="bucket = null"><LucideIcon :icon="X" class="size-3" />取消</button>
      </p>
    </div>

    <AdminError :error="listError" class="mx-4 mb-3" />
    <AdminPsnErrorTable :rows="rows" :busy="listBusy" class="border-t border-slate-100" />

    <div v-if="meta && meta.total" class="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-2.5 text-xs text-slate-500">
      <span>共 {{ meta.total.toLocaleString() }} 条，每页 {{ PER_PAGE }} 条</span>
      <Pagination v-if="totalPages > 1" :page="page" :total-pages="totalPages" @update:page="page = $event" />
    </div>
  </section>
</template>
