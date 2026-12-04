<script setup lang="ts">
import { Plus } from 'lucide'
import { adminPsnBridgeTone } from '~/utils/admin'
import type { AdminPsnBridgeNode } from '~/types/admin'
/**
 * Switches `/admin/psn` between "全部" (every bridge and account) and one bridge.
 * Each bridge carries a dot for its health; "添加 bridge" sits at the end.
 */
defineProps<{ bridges: AdminPsnBridgeNode[] }>()
const selected = defineModel<'all' | number>({ required: true })
defineEmits<{ add: [] }>()

const DOT = { good: 'bg-emerald-500', warn: 'bg-amber-500', bad: 'bg-red-500', muted: 'bg-slate-300' }
const TONE_LABEL = { good: '正常', warn: '需要留意', bad: '有问题', muted: '停用或未检查' }
</script>
<template>
  <div class="flex flex-wrap items-center gap-2">
    <div class="inline-flex flex-wrap gap-0.5 rounded-lg bg-slate-200/70 p-0.5" role="tablist" aria-label="bridge">
      <button
        type="button"
        role="tab"
        class="h-7 rounded-md px-3 text-xs font-medium transition"
        :class="selected === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'"
        :aria-selected="selected === 'all'"
        @click="selected = 'all'"
      >
        全部
      </button>
      <button
        v-for="bridge in bridges"
        :key="bridge.id"
        type="button"
        role="tab"
        class="inline-flex h-7 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition"
        :class="selected === bridge.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'"
        :aria-selected="selected === bridge.id"
        @click="selected = bridge.id"
      >
        <span
          class="size-1.5 rounded-full"
          :class="DOT[adminPsnBridgeTone(bridge)]"
          :title="TONE_LABEL[adminPsnBridgeTone(bridge)]"
          aria-hidden="true"
        />
        <span :class="bridge.is_enabled ? '' : 'line-through decoration-slate-400'">{{ bridge.name }}</span>
      </button>
    </div>
    <button type="button" class="admin-link text-xs" @click="$emit('add')">
      <LucideIcon :icon="Plus" class="size-3" />添加 bridge
    </button>
  </div>
</template>
