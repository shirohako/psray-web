<script setup lang="ts">
import type { SaveTransferTier } from '~/services/saveTransfers'

/** A tier as a small coloured pill: instant in the platinum cyan, partial sky, retrigger slate. */
defineProps<{ tier: SaveTransferTier }>()
</script>

<template>
  <span
    class="inline-flex h-5 items-center gap-1 rounded-full px-2 text-[11px] font-semibold ring-1 ring-inset"
    :class="SAVE_TRANSFER_TIER_CLASS[tier].badge"
  >
    <span class="size-1.5 rounded-full" :class="SAVE_TRANSFER_TIER_CLASS[tier].dot" aria-hidden="true" />
    {{ $t(`saveTransfer.tier.${tier}.name`) }}
  </span>
</template>
