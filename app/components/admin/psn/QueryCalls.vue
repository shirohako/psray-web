<script setup lang="ts">
import type { AdminPsnErrorAttempt } from '~/types/admin'
import { adminDuration } from '~/utils/admin'
/** The calls a bridge made to Sony for one request (its X-Psn-Debug trace), oldest first. */
const props = defineProps<{ calls: AdminPsnErrorAttempt[] }>()
const ordered = computed(() => [...props.calls].sort((a, b) => a.at.localeCompare(b.at)))
</script>
<template>
  <p v-if="!calls.length" class="px-4 py-6 text-center text-[13px] text-slate-400">
    这次没有向 Sony 发请求（bridge 自己答的：参数不对、排不上队、没有可用账号……）。
  </p>
  <div v-else class="overflow-x-auto">
    <table class="w-full text-[12px]">
      <thead>
        <tr class="text-left whitespace-nowrap text-slate-500">
          <th class="px-4 py-2 font-medium">Sony 接口</th>
          <th class="px-2 py-2 font-medium">地址</th>
          <th class="px-2 py-2 font-medium">账号</th>
          <th class="px-2 py-2 font-medium">状态</th>
          <th class="px-2 py-2 font-medium">Sony 错误码</th>
          <th class="px-2 py-2 font-medium">结果</th>
          <th class="px-4 py-2 text-right font-medium">耗时</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(call, index) in ordered" :key="index" class="border-t border-slate-100 align-top">
          <td class="px-4 py-2 font-mono text-slate-900">{{ call.endpoint }}<span v-if="call.attempt > 1" class="text-slate-400"> · 第 {{ call.attempt }} 次</span></td>
          <td class="min-w-[16rem] px-2 py-2 font-mono break-all text-slate-500">{{ call.url }}</td>
          <td class="px-2 py-2 whitespace-nowrap text-slate-600">#{{ call.accountId }}</td>
          <td class="px-2 py-2 tabular-nums" :class="call.status !== null && call.status < 400 ? 'text-emerald-700' : 'text-red-600'">{{ call.status ?? '—' }}</td>
          <td class="px-2 py-2 font-mono text-slate-500">{{ call.sonyCode ?? '—' }}</td>
          <td class="px-2 py-2 text-slate-600">
            {{ call.outcome }}<span v-if="call.message" class="block text-slate-400">{{ call.message }}</span>
          </td>
          <td class="px-4 py-2 text-right whitespace-nowrap tabular-nums text-slate-600">{{ adminDuration(call.durationMs) }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
