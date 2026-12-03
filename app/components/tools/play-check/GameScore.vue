<script setup lang="ts">
import type { PlayCheckVerdict } from '~/services/playCheck'

/**
 * A game's total deduction and verdict at the right of the games list, so the
 * reader can tell which games have anything to look at without opening each.
 *
 * One box per row, as tall as the game's icon and the same width in every row,
 * so the totals line up in a column (the list header names it). The box takes
 * the verdict's tint, the verdict is named under the total, and the total takes
 * the verdict's colour, except a normal total above 0, which stays neutral: no
 * deduction at all reads green, a little reads grey. The verdict is always
 * named, because each game draws its lines at a different total: 9 can be
 * normal in one game and unusual in another.
 *
 * Colours follow `PLAY_CHECK_VERDICT_LOOKS` (the highest level in a light red),
 * toned down for a box repeated on every row.
 */
const props = defineProps<{
  score: number
  verdict: PlayCheckVerdict
}>()

/** Per verdict: the box, the total, and the verdict's name under it (quieter than the total). */
const TONES: Record<PlayCheckVerdict, { box: string; total: string; label: string }> = {
  normal: { box: 'bg-emerald-50/70 ring-emerald-100', total: 'text-emerald-700', label: 'text-emerald-600/75' },
  unusual: { box: 'bg-amber-50 ring-amber-200/70', total: 'text-amber-700', label: 'text-amber-600/75' },
  abnormal: { box: 'bg-rose-50/70 ring-rose-100', total: 'text-rose-500', label: 'text-rose-400/80' },
}

const tone = computed(() => TONES[props.verdict])
</script>

<template>
  <div class="flex h-11 min-w-18 shrink-0 flex-col items-center justify-center rounded-lg px-1.5 ring-1 ring-inset" :class="tone.box">
    <span class="sr-only">{{ $t('playCheck.result.total') }}</span>
    <span class="text-base font-bold leading-5 tabular-nums" :class="verdict === 'normal' && score > 0 ? 'text-slate-700' : tone.total">{{ formatTotal(score) }}</span>
    <span class="whitespace-nowrap text-[10px] leading-3.5" :class="tone.label">{{ $t(`playCheck.games.verdict.${verdict}`) }}</span>
  </div>
</template>
