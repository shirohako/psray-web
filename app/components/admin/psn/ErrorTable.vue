<script setup lang="ts">
import { ChevronDown } from 'lucide'
import type { AdminPsnError } from '~/types/admin'

/**
 * PSN error records as a table, newest first. A row opens (click or Enter) to show
 * the request id, the bridge's message and every call made to Sony with what Sony
 * said. Only one row is open at a time; a new list closes it.
 */
const props = defineProps<{ rows: AdminPsnError[]; busy?: boolean; showBridge?: boolean }>()
const columns = computed(() => (props.showBridge ? 8 : 7))

const open = ref<number | null>(null)
watch(() => props.rows, () => { open.value = null })
const toggle = (id: number) => { open.value = open.value === id ? null : id }

/** The answer as a small badge: 200 recovered, 4xx answers, 429 limits, 5xx faults. */
function statusClass(status: number): string {
  if (status === 200) return 'bg-emerald-50 text-emerald-700'
  if (status === 429) return 'bg-amber-50 text-amber-700'
  if (status >= 500) return 'bg-red-50 text-red-700'
  return 'bg-slate-100 text-slate-600'
}
</script>

<template>
  <div class="overflow-x-auto transition-opacity" :class="busy && rows.length ? 'opacity-55' : ''" :aria-busy="busy">
    <table class="w-full min-w-[60rem] text-left text-xs">
      <thead class="bg-slate-50 text-[11px] text-slate-400">
        <tr>
          <th class="px-4 py-2 font-medium">时间</th>
          <th v-if="showBridge" class="px-2 py-2 font-medium">bridge</th>
          <th class="px-2 py-2 font-medium">接口</th>
          <th class="px-2 py-2 font-medium">结果</th>
          <th class="px-2 py-2 font-medium">类型</th>
          <th class="px-2 py-2 font-medium">经过（每次发给 Sony 的尝试）</th>
          <th class="px-2 py-2 font-medium">对象</th>
          <th class="px-4 py-2 font-medium">账号</th>
        </tr>
      </thead>
      <tbody>
        <tr v-if="!rows.length">
          <td :colspan="columns" class="px-4 py-8 text-center text-sm text-slate-400">{{ busy ? '正在加载…' : '这个时段没有记录。' }}</td>
        </tr>
        <template v-for="error in rows" :key="error.id">
          <tr
            class="cursor-pointer border-t border-slate-100 transition hover:bg-slate-50"
            :class="open === error.id ? 'bg-slate-50' : ''"
            :aria-expanded="open === error.id"
            tabindex="0"
            @click="toggle(error.id)"
            @keydown.enter.prevent="toggle(error.id)"
          >
            <td class="whitespace-nowrap px-4 py-2 tabular-nums text-slate-400">{{ adminDate(error.occurred_at) }}</td>
            <td v-if="showBridge" class="whitespace-nowrap px-2 py-2 text-slate-600">{{ error.bridge_name ?? '—' }}</td>
            <td class="px-2 py-2 font-medium text-slate-900">{{ error.route }}</td>
            <td class="px-2 py-2">
              <span class="rounded px-1.5 py-px font-semibold tabular-nums" :class="statusClass(error.status)">{{ error.status }}</span>
            </td>
            <td class="whitespace-nowrap px-2 py-2 text-slate-600">
              <span class="inline-flex items-center gap-1.5">
                <span class="size-2 shrink-0 rounded-[2px]" :style="{ background: PSN_ERROR_KIND[error.kind]?.color }" aria-hidden="true" />
                {{ PSN_ERROR_KIND[error.kind]?.label ?? error.kind }}
              </span>
            </td>
            <td class="max-w-[22rem] truncate px-2 py-2 text-slate-600" :title="psnErrorRoute(error)">{{ psnErrorRoute(error) }}</td>
            <td class="max-w-[16rem] truncate px-2 py-2 text-slate-500" :title="error.path">{{ psnErrorSubject(error.path) }}</td>
            <td class="whitespace-nowrap px-4 py-2 font-mono text-[11px] text-slate-400">
              <span class="inline-flex items-center gap-1">
                {{ psnErrorAccounts(error) }}
                <LucideIcon :icon="ChevronDown" class="size-3 transition" :class="open === error.id ? 'rotate-180' : ''" />
              </span>
            </td>
          </tr>
          <tr v-if="open === error.id">
            <td :colspan="columns" class="px-4 pb-3">
              <div class="space-y-2 rounded-lg border border-slate-200 bg-white p-3 text-[11px] leading-5 text-slate-600">
                <p class="flex flex-wrap gap-x-4 gap-y-0.5">
                  <span><span class="text-slate-400">请求号</span> <span class="font-mono">{{ error.request_id }}</span></span>
                  <span v-if="error.priority"><span class="text-slate-400">优先级</span> {{ error.priority }}</span>
                  <span><span class="text-slate-400">用时</span> {{ adminDuration(error.duration_ms) }}</span>
                  <span v-if="error.code"><span class="text-slate-400">错误码</span> {{ error.code }}</span>
                  <span v-if="error.retry_after_ms"><span class="text-slate-400">建议等待</span> {{ adminDuration(error.retry_after_ms) }}</span>
                </p>
                <p class="break-all font-mono text-slate-500">{{ error.path }}</p>
                <p v-if="error.message" class="text-slate-700">{{ error.message }}</p>
                <ol v-if="error.attempts.length" class="space-y-1 border-t border-slate-100 pt-2">
                  <li v-for="(attempt, index) in error.attempts" :key="index" class="flex flex-wrap items-baseline gap-x-2">
                    <span class="tabular-nums text-slate-400">{{ index + 1 }}. {{ psnErrorTime(attempt.at, false) }}</span>
                    <span class="font-semibold text-slate-900">{{ attempt.endpoint }}</span>
                    <span class="tabular-nums">{{ attempt.status ?? '—' }}</span>
                    <span class="text-slate-500">{{ attempt.outcome }}</span>
                    <span v-if="attempt.sonyCode !== null" class="text-slate-500">Sony {{ attempt.sonyCode }}</span>
                    <span class="text-slate-400">账号 #{{ attempt.accountId }} · {{ adminDuration(attempt.durationMs) }}</span>
                    <span v-if="attempt.message" class="w-full text-slate-500">{{ attempt.message }}</span>
                    <span v-if="attempt.referenceId" class="w-full font-mono text-slate-400">ref {{ attempt.referenceId }}</span>
                  </li>
                </ol>
                <p v-else class="border-t border-slate-100 pt-2 text-slate-400">没有发给 Sony 的尝试。</p>
              </div>
            </td>
          </tr>
        </template>
      </tbody>
    </table>
  </div>
</template>
