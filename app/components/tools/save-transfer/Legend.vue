<script setup lang="ts">
import type { SaveTransferTier } from '~/services/saveTransfers'

/**
 * The three tiers explained, each with how many games have it in either
 * direction. A tier is also a filter: clicking one shows only its games,
 * clicking it again shows everything. The page opens on 秒白 (instant).
 * From sm each tier is a card with its hint; on phones they're one row of
 * small tiles (name over count) and only the selected tier's hint shows, under
 * the row.
 */
defineProps<{
  counts: Record<SaveTransferTier, number>
  selected: SaveTransferTier | null
}>()
const emit = defineEmits<{ select: [tier: SaveTransferTier | null] }>()
</script>

<template>
  <div>
    <!-- Phones: three tiles as wide as their names (so 一部オートポップ still fits at 360px). -->
    <div class="flex gap-1.5 sm:grid sm:grid-cols-3 sm:gap-2">
      <button
        v-for="tier in SAVE_TRANSFER_TIERS"
        :key="tier"
        type="button"
        class="group flex min-w-0 flex-auto flex-col gap-0.5 rounded-lg border bg-white p-2 text-left shadow-sm transition hover:border-slate-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 sm:gap-1.5 sm:p-3"
        :class="selected === tier ? ['border-transparent ring-2', SAVE_TRANSFER_TIER_CLASS[tier].ring] : 'border-slate-200'"
        :aria-pressed="selected === tier"
        @click="emit('select', selected === tier ? null : tier)"
      >
        <!-- Phones: the name (no pill) over the count; on a screen too narrow even for that, the name truncates rather than wraps. -->
        <span class="flex min-w-0 items-center gap-1.5 text-[11px] font-semibold leading-4 sm:hidden" :class="SAVE_TRANSFER_TIER_CLASS[tier].text">
          <span class="size-1.5 shrink-0 rounded-full" :class="SAVE_TRANSFER_TIER_CLASS[tier].dot" aria-hidden="true" />
          <span class="truncate">{{ $t(`saveTransfer.tier.${tier}.name`) }}</span>
        </span>
        <span class="text-base font-semibold tabular-nums leading-6 text-slate-900 sm:hidden">{{ fmt(counts[tier]) }}</span>

        <span class="flex items-center justify-between gap-2 max-sm:hidden">
          <ToolsSaveTransferTierBadge :tier="tier" />
          <span class="text-sm font-semibold tabular-nums text-slate-900">{{ fmt(counts[tier]) }}</span>
        </span>
        <span class="text-xs leading-5 text-slate-500 max-sm:hidden">{{ $t(`saveTransfer.tier.${tier}.hint`) }}</span>
      </button>
    </div>
    <p v-if="selected" class="mt-2 px-0.5 text-xs leading-5 text-slate-500 sm:hidden">
      {{ $t('saveTransfer.tierHint', { name: $t(`saveTransfer.tier.${selected}.name`), hint: $t(`saveTransfer.tier.${selected}.hint`) }) }}
    </p>
  </div>
</template>
