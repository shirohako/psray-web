<script setup lang="ts">
import type { AdminPsnErrorKind } from '~/types/admin'

/**
 * The PSN error kinds as a row of toggle buttons: the chart's legend (a swatch per
 * kind, the text in the normal inks) and the list's kind filter, each with its count
 * for the current range, bar and search. "全部" clears the filter; clicking the
 * selected kind again does too. Kinds with nothing in the range dim but stay clickable.
 */
const props = defineProps<{ counts: Record<AdminPsnErrorKind, number> | null }>()
const kind = defineModel<AdminPsnErrorKind | null>({ required: true })

const all = computed(() => (props.counts ? Object.values(props.counts).reduce((sum, n) => sum + n, 0) : null))
</script>

<template>
  <div class="flex flex-wrap gap-1.5" role="group" aria-label="类型">
    <button
      type="button"
      class="inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium ring-1 ring-inset transition"
      :class="kind === null ? 'bg-slate-900 text-white ring-slate-900' : 'text-slate-600 ring-slate-200 hover:bg-slate-50'"
      :aria-pressed="kind === null"
      @click="kind = null"
    >
      全部<span v-if="all !== null" class="tabular-nums" :class="kind === null ? 'text-white/70' : 'text-slate-400'">{{ all.toLocaleString() }}</span>
    </button>
    <button
      v-for="option in PSN_ERROR_KINDS"
      :key="option.value"
      type="button"
      class="inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium ring-1 ring-inset transition"
      :class="[
        kind === option.value ? 'bg-slate-100 text-slate-900 ring-slate-400' : 'text-slate-600 ring-slate-200 hover:bg-slate-50',
        counts && !counts[option.value] && kind !== option.value ? 'opacity-50' : '',
      ]"
      :title="option.hint"
      :aria-pressed="kind === option.value"
      @click="kind = kind === option.value ? null : option.value"
    >
      <span class="size-2.5 shrink-0 rounded-[3px]" :style="{ background: option.color }" aria-hidden="true" />
      {{ option.label }}
      <span v-if="counts" class="tabular-nums text-slate-400">{{ (counts[option.value] ?? 0).toLocaleString() }}</span>
    </button>
  </div>
</template>
