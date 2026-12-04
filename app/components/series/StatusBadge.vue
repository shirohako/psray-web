<script setup lang="ts">
import { Check } from 'lucide'
import type { SeriesStatus } from '~/services/series'

/**
 * A player's overall standing in a series: fully cleared, partly cleared, in progress or not started.
 *
 * `uniform` gives every badge the width of the widest of the played statuses
 * in the current language (the labels are stacked, hidden, in one grid cell),
 * so a column of badges in a list lines up whatever the language; the label
 * never wraps. `dark` is for a dark ground (the series page's hero).
 */
defineProps<{ status: SeriesStatus; size?: 'sm' | 'md'; uniform?: boolean; dark?: boolean }>()

const TONE: Record<SeriesStatus, string> = {
  complete: 'bg-cyan-50 text-cyan-700 ring-cyan-200',
  partial: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  started: 'bg-slate-100 text-slate-600 ring-slate-200',
  none: 'bg-white text-slate-400 ring-slate-200',
}
const DARK_TONE: Record<SeriesStatus, string> = {
  complete: 'bg-cyan-400/15 text-cyan-300 ring-cyan-300/30',
  partial: 'bg-emerald-400/15 text-emerald-300 ring-emerald-300/30',
  started: 'bg-white/10 text-slate-200 ring-white/15',
  none: 'bg-white/5 text-slate-400 ring-white/10',
}

/** What a list of played series can show; `none` only appears on a series page. */
const SIZED_BY: readonly SeriesStatus[] = ['complete', 'partial', 'started']
</script>

<template>
  <span
    class="inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-full font-semibold ring-1 ring-inset"
    :class="[(dark ? DARK_TONE : TONE)[status], size === 'sm' ? 'h-5 px-2 text-[11px]' : 'h-6 px-2.5 text-xs']"
  >
    <span class="grid">
      <template v-if="uniform">
        <span v-for="key in SIZED_BY" :key="key" class="invisible col-start-1 row-start-1 inline-flex items-center gap-1" aria-hidden="true">
          <LucideIcon v-if="key === 'complete'" :icon="Check" class="size-3" stroke-width="3" />{{ $t(`series.status.${key}`) }}
        </span>
      </template>
      <span class="col-start-1 row-start-1 inline-flex items-center justify-center gap-1">
        <LucideIcon v-if="status === 'complete'" :icon="Check" class="size-3" stroke-width="3" />{{ $t(`series.status.${status}`) }}
      </span>
    </span>
  </span>
</template>
