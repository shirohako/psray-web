<script setup lang="ts">
import { Info } from 'lucide'
import type { PlayCheckVerdict } from '~/services/playCheck'

/**
 * The three verdicts as a segmented scale, with a marker over the player's
 * (on a phone, as three rows with the player's raised).
 * Each level says how many platinum holders it takes in and the total
 * deduction it takes in this game (the reference platinum holders' own 99%
 * and 99.9% lines). Above the scale, how the player's total compares.
 */
const props = defineProps<{
  verdict: PlayCheckVerdict
  score: number
  /** Highest reference share the total is above (API `percentile`). */
  percentile: number
  /** The model's `score_quantiles`. */
  quantiles: { share: number, score: number }[]
}>()

const { locale, t } = useI18n()

const line = (share: number) => props.quantiles.find(item => item.share === share)?.score

const levels = computed(() => {
  const q99 = line(0.99)
  const q999 = line(0.999)
  const bound: Record<PlayCheckVerdict, string> = {
    normal: q99 == null ? '' : t('playCheck.scale.atMost', { score: formatTotal(q99) }),
    unusual: q99 == null ? '' : t('playCheck.scale.above', { score: formatTotal(q99) }),
    abnormal: q999 == null ? '' : t('playCheck.scale.above', { score: formatTotal(q999) }),
  }
  return PLAY_CHECK_VERDICT_ORDER.map(verdict => ({
    verdict,
    look: PLAY_CHECK_VERDICT_LOOKS[verdict],
    current: verdict === props.verdict,
    bound: bound[verdict],
  }))
})

/** How the player's total compares with the platinum holders'. */
const standing = computed(() => {
  if (props.percentile <= 0) return t('playCheck.result.percentile.none')
  if (props.percentile >= 1) return t('playCheck.result.percentile.all')
  return t('playCheck.result.percentile.some', { share: sharePercent(props.percentile, locale.value) })
})

/**
 * The 99.9% line when the player is above it yet only `unusual`: abnormal
 * also needs strong evidence on several trophies.
 */
const weakAbove = computed(() => {
  const q999 = line(0.999)
  return props.verdict === 'unusual' && q999 != null && props.score > q999 ? q999 : null
})
</script>

<template>
  <div class="rounded-lg bg-slate-50 px-3 pt-3 pb-3.5 ring-1 ring-inset ring-slate-200/70 sm:px-4 sm:pt-3.5 sm:pb-4">
    <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 text-xs leading-5">
      <p class="text-slate-500">{{ $t('playCheck.scale.title') }}</p>
      <p class="font-medium text-slate-700">{{ standing }}</p>
    </div>
    <!-- Phones: one row per level, a colour bar down the side, the player's row raised. -->
    <ol class="mt-3 space-y-1.5 sm:hidden">
      <li
        v-for="item in levels"
        :key="item.verdict"
        class="flex gap-3 rounded-md px-2.5 py-2"
        :class="item.current ? 'bg-white shadow-sm ring-1 ring-slate-200' : ''"
        :aria-current="item.current ? 'true' : undefined"
      >
        <span class="w-1.5 shrink-0 rounded-full" :class="item.current ? item.look.meter : item.look.track" />
        <div class="min-w-0 flex-1">
          <div class="flex items-center justify-between gap-2">
            <p class="inline-flex items-center gap-1 text-[13px] font-semibold leading-5" :class="item.current ? item.look.heading : 'text-slate-500'">
              <LucideIcon :icon="item.look.icon" class="size-3.5 shrink-0" />{{ $t(`playCheck.verdict.${item.verdict}.label`) }}
            </p>
            <span
              v-if="item.current"
              class="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ring-1 ring-inset"
              :class="item.look.badge"
              :title="$t('playCheck.result.distribution.player', { score: formatTotal(score) })"
            >
              <ToolsPlayCheckScoreGauge class="size-3.5 shrink-0" />{{ formatTotal(score) }}
            </span>
          </div>
          <!-- Share and line on lines of their own, so neither breaks mid-phrase. -->
          <p class="mt-0.5 text-xs leading-5" :class="item.current ? 'text-slate-700' : 'text-slate-500'">{{ $t(`playCheck.scale.share.${item.verdict}`) }}</p>
          <p v-if="item.bound" class="text-xs leading-5 whitespace-nowrap tabular-nums" :class="item.current ? 'text-slate-700' : 'text-slate-500'">{{ item.bound }}</p>
          <p v-if="item.verdict === 'abnormal'" class="text-xs leading-5" :class="item.current ? 'text-slate-700' : 'text-slate-500'">
            {{ $t('playCheck.scale.evidence') }}
          </p>
        </div>
      </li>
    </ol>

    <!-- From sm up: the levels side by side as one bar, the marker over the player's. -->
    <ol class="mt-1 hidden grid-cols-3 gap-2 sm:grid">
      <li v-for="item in levels" :key="item.verdict" class="flex flex-col" :aria-current="item.current ? 'true' : undefined">
        <!-- The player's marker, over their verdict -->
        <div class="flex h-8 items-end justify-center pb-1.5">
          <span
            v-if="item.current"
            class="relative inline-flex items-center gap-1 rounded-md bg-slate-900 px-1.5 py-0.5 text-[11px] font-semibold whitespace-nowrap text-white tabular-nums shadow-sm after:absolute after:top-full after:left-1/2 after:-translate-x-1/2 after:border-x-4 after:border-t-4 after:border-x-transparent after:border-t-slate-900"
            :title="$t('playCheck.result.distribution.player', { score: formatTotal(score) })"
          >
            <ToolsPlayCheckScoreGauge class="size-3.5 shrink-0" />{{ formatTotal(score) }}
          </span>
        </div>
        <div class="h-2.5 rounded-full" :class="item.current ? item.look.meter : item.look.track" />
        <div class="mt-2.5 space-y-0.5 text-center text-balance">
          <p class="inline-flex items-center gap-1 text-xs font-semibold" :class="item.current ? item.look.heading : 'text-slate-500'">
            <LucideIcon :icon="item.look.icon" class="size-3.5 shrink-0" />{{ $t(`playCheck.verdict.${item.verdict}.label`) }}
          </p>
          <p class="text-[11px] leading-4" :class="item.current ? 'text-slate-700' : 'text-slate-500'">
            {{ $t(`playCheck.scale.share.${item.verdict}`) }}
          </p>
          <p class="text-[11px] leading-4 tabular-nums" :class="item.current ? 'text-slate-600' : 'text-slate-500'">{{ item.bound }}</p>
          <p v-if="item.verdict === 'abnormal'" class="text-[11px] leading-4" :class="item.current ? 'text-slate-600' : 'text-slate-500'">
            {{ $t('playCheck.scale.evidence') }}
          </p>
        </div>
      </li>
    </ol>
    <p v-if="weakAbove != null" class="mt-3 flex items-start gap-1.5 border-t border-slate-200/70 pt-2.5 text-[11px] leading-4 text-slate-500">
      <LucideIcon :icon="Info" class="mt-px size-3.5 shrink-0" />
      <span>{{ $t('playCheck.scale.notAbnormal', { score: formatTotal(weakAbove) }) }}</span>
    </p>
  </div>
</template>
