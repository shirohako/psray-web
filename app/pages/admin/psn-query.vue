<script setup lang="ts">
import { Copy, Search } from 'lucide'
import type { AdminPsnQueryEndpoint, AdminPsnQueryMeta, AdminPsnQueryParam, AdminPsnQueryResult } from '~/types/admin'
import { adminDuration } from '~/utils/admin'
/**
 * "PSN 查询": call the PSN endpoints sync uses, through a bridge, and see the answer
 * three ways: laid out, as raw JSON, and as every call the bridge made to Sony for it
 * (endpoint, PSN account, status, Sony code, time). Each query spends the PSN accounts'
 * real budget; the tight ones (identity, search) are marked. API: docs/api/admin/psn/query.md.
 */
definePageMeta({ layout: 'admin', auth: { roles: 'admin' } })
const api = useAdminApi()
const route = useRoute()
const router = useRouter()

const meta = ref<AdminPsnQueryMeta | null>(null)
const loadError = ref<any>(null)
onMounted(async () => {
  try {
    meta.value = await api.get<AdminPsnQueryMeta>('/psn/query')
  } catch (e) {
    loadError.value = e
  }
})

// The chosen endpoint lives in the URL, so a query page can be linked to.
const selected = ref<AdminPsnQueryEndpoint['key']>((route.query.endpoint as AdminPsnQueryEndpoint['key']) || 'titles')
watch(selected, (key) => void router.replace({ query: { ...route.query, endpoint: key } }))
const endpoint = computed(() => meta.value?.endpoints.find((e) => e.key === selected.value) ?? meta.value?.endpoints[0] ?? null)
const needs = (param: AdminPsnQueryParam) => endpoint.value?.params.includes(param) ?? false

const form = reactive({
  psnid: '',
  account: (route.query.account as string) || '',
  np: '',
  service: '',
  lang: '',
  limit: 100,
  offset: 0,
  bridge: null as number | null,
})

const running = ref(false)
const runError = ref<any>(null)
const result = ref<AdminPsnQueryResult | null>(null)
const tab = ref<'result' | 'json' | 'calls'>('result')

async function run() {
  const current = endpoint.value
  if (!current || running.value) return
  running.value = true
  runError.value = null
  const body: Record<string, unknown> = { endpoint: current.key }
  for (const param of current.params) {
    const value = form[param]
    if (value !== '' && value !== null) body[param] = typeof value === 'string' ? value.trim() : value
  }
  if (form.bridge !== null) body.bridge = form.bridge
  try {
    result.value = await api.write<AdminPsnQueryResult>('/psn/query', body)
    tab.value = 'result'
  } catch (e) {
    runError.value = e
  } finally {
    running.value = false
  }
}

/** A link in the result: switch endpoint, fill what it carries, and run. */
function go(key: AdminPsnQueryEndpoint['key'], params: Record<string, string | number>) {
  selected.value = key
  Object.assign(form, params)
  void run()
}

const BUDGET_TIGHT = new Set(['user', 'search'])
const query = computed(() => {
  const entries = Object.entries(result.value?.query ?? {})
  return entries.length ? `?${new URLSearchParams(entries.map(([k, v]) => [k, String(v)])).toString()}` : ''
})
const json = computed(() => JSON.stringify(result.value?.body ?? null, null, 2))
const copied = ref(false)
async function copyJson() {
  try {
    await navigator.clipboard.writeText(json.value)
    copied.value = true
    setTimeout(() => (copied.value = false), 1500)
  } catch {
    copied.value = false
  }
}
</script>
<template>
  <AdminPageHeader :icon="Search" title="PSN 查询" description="直接调用同步用到的 PSN 接口（经 bridge）。每次查询都花 PSN 账号的真实额度。" />

  <AdminError v-if="loadError" :error="loadError" class="mt-5" />
  <div v-else-if="!meta" class="admin-panel mt-5 p-4 text-[13px] text-slate-400" aria-busy="true">正在加载…</div>

  <div v-else class="mt-5 grid items-start gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
    <!-- 接口列表 -->
    <section class="admin-panel overflow-hidden">
      <header class="admin-panel-head"><h2 class="admin-panel-title">同步用到的接口</h2></header>
      <button
        v-for="item in meta.endpoints"
        :key="item.key"
        type="button"
        class="block w-full border-t border-slate-100 px-4 py-2.5 text-left transition first:border-t-0 hover:bg-slate-50"
        :class="item.key === endpoint?.key ? 'bg-blue-50/70 shadow-[inset_3px_0_0_var(--color-blue-600)]' : ''"
        :aria-pressed="item.key === endpoint?.key"
        @click="selected = item.key"
      >
        <span class="flex items-center justify-between gap-2">
          <span class="text-[13px]" :class="item.key === endpoint?.key ? 'font-semibold text-slate-950' : 'font-medium text-slate-800'">{{ item.label }}</span>
          <span class="flex shrink-0 gap-1">
            <span
              v-for="budget in item.budgets"
              :key="budget"
              class="rounded-full border px-1.5 text-[10.5px]"
              :class="BUDGET_TIGHT.has(budget) ? 'border-amber-200 bg-amber-50 text-amber-800' : 'border-slate-200 bg-slate-50 text-slate-600'"
              :title="BUDGET_TIGHT.has(budget) ? `花 ${budget} 组的额度：Sony 给得紧` : `花 ${budget} 组的额度`"
            >{{ budget }}</span>
          </span>
        </span>
        <span class="mt-0.5 block text-[11.5px] text-slate-500">{{ item.sony }}</span>
      </button>
      <p class="border-t border-slate-100 px-4 py-2 text-[11px] text-slate-400">
        标签是花哪个限流组的额度；<span class="text-amber-700">黄色</span>的 Sony 给得紧（identity 按 PSN 账号每约 15 分钟一个窗口）。
      </p>
    </section>

    <div class="min-w-0 space-y-4">
      <!-- 参数 -->
      <form v-if="endpoint" class="admin-panel p-4" @submit.prevent="run">
        <div class="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 class="text-[14px] font-semibold text-slate-950">{{ endpoint.label }}</h2>
          <span class="font-mono text-[11.5px] text-slate-500">{{ endpoint.path }} → Sony {{ endpoint.sony }}</span>
        </div>
        <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label v-if="needs('psnid')" class="block sm:col-span-2">
            <span class="mb-1 block text-xs font-medium text-slate-700">PSN ID</span>
            <input v-model="form.psnid" class="admin-input font-mono" placeholder="如 example_user" autocomplete="off" />
          </label>
          <label v-if="needs('account')" class="block sm:col-span-2">
            <span class="mb-1 block text-xs font-medium text-slate-700">account_id，或站内已有的 PSN ID</span>
            <input v-model="form.account" class="admin-input font-mono" placeholder="如 1000000000000000001" autocomplete="off" />
          </label>
          <label v-if="needs('np')" class="block">
            <span class="mb-1 block text-xs font-medium text-slate-700">奖杯组 ID</span>
            <input v-model="form.np" class="admin-input font-mono" placeholder="NPWR12345_00" autocomplete="off" />
          </label>
          <label v-if="needs('service')" class="block">
            <span class="mb-1 block text-xs font-medium text-slate-700">奖杯服务</span>
            <select v-model="form.service" class="admin-input">
              <option v-if="endpoint.key === 'set'" value="">自动（两个都试）</option>
              <option v-else value="" disabled>选一个</option>
              <option value="trophy">trophy（PS3/PS4/Vita）</option>
              <option value="trophy2">trophy2（PS5）</option>
            </select>
          </label>
          <label v-if="needs('lang')" class="block">
            <span class="mb-1 block text-xs font-medium text-slate-700">语言</span>
            <input v-model="form.lang" class="admin-input font-mono" placeholder="留空为默认；如 zh-Hans、ja" autocomplete="off" />
          </label>
          <label v-if="needs('limit')" class="block">
            <span class="mb-1 block text-xs font-medium text-slate-700">每页条数（1–800）</span>
            <input v-model.number="form.limit" type="number" min="1" max="800" class="admin-input" />
          </label>
          <label v-if="needs('offset')" class="block">
            <span class="mb-1 block text-xs font-medium text-slate-700">起始偏移</span>
            <input v-model.number="form.offset" type="number" min="0" class="admin-input" />
          </label>
          <label class="block">
            <span class="mb-1 block text-xs font-medium text-slate-700">经哪个 bridge</span>
            <select v-model="form.bridge" class="admin-input">
              <option :value="null">本机</option>
              <option v-for="bridge in meta.bridges.filter((b) => !b.is_local)" :key="bridge.id" :value="bridge.id">
                {{ bridge.name }}{{ bridge.is_enabled ? '' : '（已停用）' }}
              </option>
            </select>
          </label>
        </div>
        <div class="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p class="text-[11.5px] text-slate-400">花的是 PSN 账号的真实额度；按「有人在页面上等」的优先级排队，排不上 5 秒内就答限流。</p>
          <button type="submit" class="admin-button admin-primary" :disabled="running">{{ running ? '查询中…' : '查询' }}</button>
        </div>
        <AdminError :error="runError" class="mt-3" />
      </form>

      <!-- 结果 -->
      <section v-if="result" class="admin-panel overflow-hidden">
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-slate-200 px-4 py-2.5 text-[12px] text-slate-500">
          <span class="font-mono break-all text-slate-900">GET {{ result.path }}{{ query }}</span>
          <span v-if="result.status !== null" class="font-semibold" :class="result.status < 400 ? 'text-emerald-700' : 'text-red-600'">HTTP {{ result.status }}</span>
          <span v-else class="font-semibold text-red-600">连不上</span>
          <span>{{ adminDuration(result.duration_ms) }}</span>
          <span>bridge：{{ result.bridge.name }}</span>
          <span>Sony 调用 {{ result.upstream.length }} 次</span>
          <span v-if="result.request_id" class="font-mono text-slate-400">请求号 {{ result.request_id }}</span>
          <span v-if="result.resolved" class="w-full text-slate-400">
            PSN ID {{ result.resolved.psnid }} 按站内记录换成了 account_id {{ result.resolved.account_id }}
          </span>
        </div>
        <div class="border-b border-slate-200 px-4">
          <div class="admin-utabs" role="tablist">
            <button type="button" role="tab" class="admin-utab" :aria-selected="tab === 'result'" @click="tab = 'result'">结果</button>
            <button type="button" role="tab" class="admin-utab" :aria-selected="tab === 'json'" @click="tab = 'json'">原始 JSON</button>
            <button type="button" role="tab" class="admin-utab" :aria-selected="tab === 'calls'" @click="tab = 'calls'">
              Sony 调用<span class="admin-count">{{ result.upstream.length }}</span>
            </button>
          </div>
        </div>
        <AdminPsnQueryResult v-if="tab === 'result'" :result="result" @go="go" />
        <div v-else-if="tab === 'json'" class="relative p-3">
          <button type="button" class="admin-button absolute top-5 right-5" @click="copyJson">
            <LucideIcon :icon="Copy" class="size-3.5" />{{ copied ? '已复制' : '复制' }}
          </button>
          <pre class="max-h-[70vh] overflow-auto rounded-lg bg-slate-950 p-4 font-mono text-[12px] leading-5 text-slate-100">{{ json }}</pre>
        </div>
        <AdminPsnQueryCalls v-else :calls="result.upstream" />
      </section>
    </div>
  </div>
</template>
