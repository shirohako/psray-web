<script setup lang="ts">
import { adminPsnBridgeTone, adminPsnTotals } from '~/utils/admin'
import type { AdminPsnBridgeNode } from '~/types/admin'
/**
 * "全部" on `/admin/psn`: one card per bridge, straight on the page background, so
 * they can be compared at a glance. A card opens that bridge's tab.
 */
defineProps<{ bridges: AdminPsnBridgeNode[]; localVersion: string | null }>()
defineEmits<{ select: [id: number] }>()

const TAG = 'inline-flex items-center rounded px-1.5 py-px text-[11px] font-medium ring-1 ring-inset'
const TONES = {
  good: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  warn: 'bg-amber-50 text-amber-700 ring-amber-200',
  bad: 'bg-red-50 text-red-700 ring-red-200',
  muted: 'bg-slate-100 text-slate-600 ring-slate-200',
}
const BORDER = { good: 'border-slate-200', warn: 'border-amber-200', bad: 'border-red-200', muted: 'border-slate-200' }

function summary(node: AdminPsnBridgeNode): { label: string; tone: keyof typeof TONES } {
  const tone = adminPsnBridgeTone(node)
  if (!node.is_enabled) return { label: '已停用', tone }
  const status = node.status
  if (!status) return { label: '未检查', tone }
  if (!status.reachable) return { label: '连不上', tone }
  if (!status.ready) return { label: '没有可用账号', tone }
  if (!status.upstream_healthy) return { label: 'PSN 已熔断', tone }
  if (status.config?.in_sync === false) return { label: '配置不是最新', tone }
  if (node.marked_down) return { label: '暂时不分请求', tone }
  return { label: '正常', tone }
}
const versionOf = (node: AdminPsnBridgeNode) => node.status?.version ?? node.snapshot.version
</script>
<template>
  <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
    <button
      v-for="bridge in bridges"
      :key="bridge.id"
      type="button"
      class="rounded-xl border bg-white px-4 py-3 text-left shadow-sm transition hover:border-slate-300 hover:shadow"
      :class="BORDER[adminPsnBridgeTone(bridge)]"
      @click="$emit('select', bridge.id)"
    >
      <div class="flex items-center justify-between gap-2">
        <span class="truncate text-sm font-semibold text-slate-900">{{ bridge.name }}</span>
        <span
          v-if="versionOf(bridge)"
          :class="[TAG, !bridge.is_local && localVersion && versionOf(bridge) !== localVersion ? TONES.warn : TONES.muted]"
        >v{{ versionOf(bridge) }}</span>
      </div>
      <p class="mt-1 truncate text-xs text-slate-500" :class="bridge.is_local ? '' : 'font-mono'">
        {{ bridge.is_local ? '这台服务器 · PSN_API_URL' : bridge.url }}
      </p>
      <div class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
        <span :class="[TAG, TONES[summary(bridge).tone]]">{{ summary(bridge).label }}</span>
        <span>{{ bridge.account_count }} 个账号</span>
        <span v-if="bridge.status?.reachable">请求 {{ adminPsnTotals(bridge.status.counters).requests.toLocaleString() }}</span>
      </div>
    </button>
  </div>
</template>
