<script setup lang="ts">
import type { SaveTransferTier } from '~/services/saveTransfers'

/**
 * The three tiers explained, each with how many games have it in either
 * direction. A tier is also a filter: clicking one shows only its games,
 * clicking it again shows everything. The page opens on 秒白 (instant).
 */
defineProps<{
  counts: Record<SaveTransferTier, number>
  selected: SaveTransferTier | null
}>()
const emit = defineEmits<{ select: [tier: SaveTransferTier | null] }>()
</script>

<template>
  <div class="grid gap-2 sm:grid-cols-3">
    <button
      v-for="tier in SAVE_TRANSFER_TIERS"
      :key="tier"
      type="button"
      class="group flex flex-col gap-1.5 rounded-lg border bg-white p-3 text-left shadow-sm transition hover:border-slate-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
      :class="selected === tier ? ['border-transparent ring-2', SAVE_TRANSFER_TIER_CLASS[tier].ring] : 'border-slate-200'"
      :aria-pressed="selected === tier"
      @click="emit('select', selected === tier ? null : tier)"
    >
      <span class="flex items-center justify-between gap-2">
        <ToolsSaveTransferTierBadge :tier="tier" />
        <span class="text-sm font-semibold tabular-nums text-slate-900">{{ fmt(counts[tier]) }}</span>
      </span>
      <span class="text-xs leading-5 text-slate-500">{{ $t(`saveTransfer.tier.${tier}.hint`) }}</span>
    </button>
  </div>
</template>
