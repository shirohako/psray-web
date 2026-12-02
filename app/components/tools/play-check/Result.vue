<script setup lang="ts">
import { ChevronRight, CircleSlash, Info, Layers, Trophy } from 'lucide'
import type { PlayCheckResult } from '~/services/playCheck'

/**
 * A play check result: the verdict and how it was reached (three evidence
 * dimensions, the strongest evidence), save-import hints, and the player's
 * trophy timeline with the trophies the evidence names marked. A result the
 * API couldn't score (`status` other than `ok`) shows why instead.
 */
const props = defineProps<{ result: PlayCheckResult }>()

const { locale } = useI18n()

const scored = computed(() => (props.result.status === 'ok' && props.result.verdict ? props.result : null))
const look = computed(() => (scored.value ? PLAY_CHECK_VERDICT_LOOKS[scored.value.verdict!] : null))

/** Patterns the game's model has and how many the player broke, per dimension; null if either is missing. */
const ruleCounts = computed(() => {
  const total = props.result.model?.rule_counts
  const violated = scored.value?.violation_counts
  return total && violated ? { total, violated } : null
})
const rules = computed(() => (ruleCounts.value
  ? { total: playCheckRuleTotal(ruleCounts.value.total), violated: playCheckRuleTotal(ruleCounts.value.violated) }
  : null))

/** Each dimension's deduction and its broken / all patterns. */
const dimensions = computed(() => {
  const values = scored.value?.dimensions
  if (!values) return []
  const counts = ruleCounts.value
  return PLAY_CHECK_DIMENSIONS.map(key => ({
    key,
    points: values[key],
    rules: counts ? { total: counts.total[key], violated: counts.violated[key] } : null,
  }))
})

const percentile = computed(() => {
  const value = scored.value?.percentile ?? 0
  if (value <= 0) return { key: 'none', share: '' }
  if (value >= 1) return { key: 'all', share: '' }
  return { key: 'some', share: sharePercent(value, locale.value) }
})

const hiddenEvidence = computed(() => Math.max(0, (scored.value?.evidence_total ?? 0) - (scored.value?.evidence?.length ?? 0)))
const flaggedCount = computed(() => props.result.timeline.filter(row => row.flag_weight != null).length)

const FLAG_ROW = { none: '', weak: 'bg-amber-50/60', strong: 'bg-rose-50/70' } as const
const FLAG_BAR = { none: 'bg-transparent', weak: 'bg-amber-400', strong: 'bg-rose-500' } as const
</script>

<template>
  <section class="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
    <!-- Game and player -->
    <header class="flex items-center gap-3 border-b border-slate-100 p-4">
      <AppLink :to="`/trophies/${result.trophy_set.id}`" class="relative flex h-14 w-24 shrink-0 items-center justify-center">
        <TrophySetImage :src="result.trophy_set.icon_url" :alt="result.trophy_set.name" :platform="result.trophy_set.platform" />
      </AppLink>
      <div class="min-w-0 flex-1 space-y-1">
        <AppLink :to="`/trophies/${result.trophy_set.id}`" class="block truncate text-sm font-semibold text-slate-900 hover:underline">
          {{ result.trophy_set.name }}
        </AppLink>
        <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
          <span
            v-for="platform in result.trophy_set.platform"
            :key="platform"
            class="inline-flex h-4 items-center rounded px-1.5 text-[10px] font-bold leading-none"
            :class="platformBadgeClass(platform)"
          >{{ platformLabel(platform) }}</span>
          <AppLink :to="`/p/${result.user.psnid}`" class="inline-flex min-w-0 items-center gap-1.5 font-medium text-slate-700 hover:underline">
            <UserAvatar :psnid="result.user.psnid" :src="result.user.avatar_url" class="size-4" />
            <span class="truncate">{{ result.user.psnid }}</span>
          </AppLink>
          <template v-if="result.progress">
            <span class="tabular-nums">{{ result.progress.progress }}%</span>
            <span v-if="result.progress.earned_platinum" class="inline-flex items-center gap-0.5 text-cyan-600">
              <LucideIcon :icon="Trophy" class="size-3" />{{ $t('trophy.tier.platinum') }}
            </span>
          </template>
        </div>
      </div>
    </header>

    <!-- Other editions the player has progress on: maybe an imported save.
         Shown before the verdict so it's read as context for it. -->
    <ul v-if="result.hints.length" class="space-y-2 border-b border-slate-100 p-4 sm:px-5">
      <li v-for="hint in result.hints" :key="hint.trophy_set.id" class="flex items-start gap-2.5 rounded-md bg-sky-50/70 p-3 text-xs leading-5 text-slate-600">
        <LucideIcon :icon="Layers" class="mt-0.5 size-4 shrink-0 text-sky-600" />
        <i18n-t keypath="playCheck.hint.stack" scope="global" tag="p">
          <template #name>
            <AppLink :to="`/trophies/${hint.trophy_set.id}`" class="font-medium text-slate-900 hover:underline">{{ hint.trophy_set.name }}</AppLink>
          </template>
          <template #platform>{{ hint.trophy_set.platform.map(platformLabel).join(' / ') }}</template>
          <template #progress>{{ hint.progress }}</template>
          <template #date><LocalTime :value="hint.first_earned_at" format="day" /></template>
        </i18n-t>
      </li>
    </ul>

    <!-- Not scored: say why. -->
    <div v-if="!scored" class="flex items-start gap-3 p-4 text-sm leading-6 text-slate-600">
      <LucideIcon :icon="CircleSlash" class="mt-1 size-4 shrink-0 text-slate-400" />
      <p>{{ $t(`playCheck.status.${result.status}`, { count: fmt(PLAY_CHECK_MIN_PLATINUM) }) }}</p>
    </div>

    <template v-else>
      <!-- Verdict -->
      <div class="grid gap-5 border-b border-slate-100 p-4 sm:grid-cols-[1fr_16rem] sm:p-5">
        <div class="space-y-2">
          <span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-semibold ring-1 ring-inset" :class="look!.badge">
            <LucideIcon :icon="look!.icon" class="size-4" />
            {{ $t(`playCheck.verdict.${scored.verdict}.label`) }}
          </span>
          <p class="text-sm leading-6 text-slate-600">{{ $t(`playCheck.verdict.${scored.verdict}.description`) }}</p>
          <p class="text-xs text-slate-500">{{ $t(`playCheck.result.percentile.${percentile.key}`, { share: percentile.share }) }}</p>
        </div>
        <div class="space-y-2">
          <div class="flex items-baseline justify-between">
            <span class="text-xs font-medium text-slate-500">{{ $t('playCheck.result.normality') }}</span>
            <span class="text-2xl font-bold tabular-nums" :class="look!.text">{{ scored.normality }}<span class="text-sm font-medium text-slate-400"> / 100</span></span>
          </div>
          <div class="h-2 overflow-hidden rounded-full bg-slate-100" role="meter" :aria-valuenow="scored.normality" aria-valuemin="0" aria-valuemax="100" :aria-label="$t('playCheck.result.normality')">
            <div class="h-full rounded-full transition-[width] duration-700" :class="look!.meter" :style="{ width: `${scored.normality}%` }" />
          </div>
          <p class="text-[11px] leading-4 text-slate-400">{{ $t('playCheck.result.normalityHint') }}</p>
        </div>
      </div>

      <!-- Deductions per dimension, and how many of the game's patterns were broken. -->
      <div class="border-b border-slate-100 p-4 sm:p-5">
        <div class="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h2 class="text-sm font-semibold text-slate-900">{{ $t('playCheck.result.deductions') }}</h2>
          <p v-if="rules" class="text-xs tabular-nums text-slate-500">
            <i18n-t keypath="playCheck.result.rules" scope="global" tag="span">
              <template #count>{{ fmt(rules.total) }}</template>
              <template #violated><span class="font-semibold text-slate-900">{{ fmt(rules.violated) }}</span></template>
            </i18n-t>
          </p>
        </div>
        <div class="grid gap-3 sm:grid-cols-3">
          <div v-for="dimension in dimensions" :key="dimension.key" class="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50/60 p-3">
            <div class="flex items-baseline justify-between gap-2">
              <span class="text-xs font-medium text-slate-700">{{ $t(`playCheck.dimensions.${dimension.key}.name`) }}</span>
              <span class="text-sm font-semibold tabular-nums" :class="dimension.points > 0 ? 'text-slate-900' : 'text-slate-400'">−{{ formatPoints(dimension.points) }}</span>
            </div>
            <p v-if="dimension.rules" class="text-[11px] leading-4 tabular-nums text-slate-500">
              <i18n-t keypath="playCheck.result.ruleCount" scope="global" tag="span">
                <template #count>{{ fmt(dimension.rules.total) }}</template>
                <template #violated>
                  <span :class="dimension.rules.violated > 0 ? 'font-semibold text-slate-900' : ''">{{ fmt(dimension.rules.violated) }}</span>
                </template>
              </i18n-t>
            </p>
            <p class="text-[11px] leading-4 text-slate-400">{{ $t(`playCheck.dimensions.${dimension.key}.hint`) }}</p>
          </div>
        </div>
        <!-- Broken patterns outnumber the evidence: say why. -->
        <p v-if="rules && rules.violated > (scored.evidence_total ?? 0)" class="mt-3 text-[11px] leading-4 text-slate-500">
          {{ $t('playCheck.result.counted', { count: fmt(scored.evidence_total ?? 0) }) }}
        </p>
      </div>

      <!-- Evidence -->
      <div class="border-b border-slate-100">
        <h2 class="px-4 pt-4 text-sm font-semibold text-slate-900 sm:px-5">{{ $t('playCheck.result.evidence') }}</h2>
        <p v-if="!scored.evidence?.length" class="px-4 py-4 text-sm text-slate-500 sm:px-5">{{ $t('playCheck.result.noEvidence') }}</p>
        <ul v-else class="divide-y divide-slate-100">
          <ToolsPlayCheckEvidence
            v-for="(item, index) in scored.evidence"
            :key="index"
            :evidence="item"
            :base-trophies="result.base_trophies"
          />
        </ul>
        <p v-if="hiddenEvidence" class="px-4 pb-4 text-xs text-slate-400 sm:px-5">{{ $t('playCheck.result.moreEvidence', { count: hiddenEvidence }) }}</p>
      </div>
    </template>

    <!-- Timeline -->
    <details v-if="result.timeline.length" class="group border-b border-slate-100">
      <summary class="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-semibold text-slate-900 transition hover:bg-slate-50 sm:px-5 [&::-webkit-details-marker]:hidden">
        <LucideIcon :icon="ChevronRight" class="size-4 text-slate-400 transition group-open:rotate-90" />
        {{ $t('playCheck.result.timeline') }}
        <span class="text-xs font-normal text-slate-500">
          {{ $t('playCheck.result.timelineCount', { count: result.timeline.length }) }}<template v-if="flaggedCount"> · {{ $t('playCheck.result.flaggedCount', { count: flaggedCount }) }}</template>
        </span>
      </summary>
      <ol class="max-h-[32rem] overflow-y-auto border-t border-slate-100">
        <li
          v-for="(row, index) in result.timeline"
          :key="row.id"
          class="relative flex items-center gap-3 py-1.5 pr-4 pl-5 text-xs sm:pr-5"
          :class="FLAG_ROW[flagLevel(row.flag_weight)]"
        >
          <span class="absolute inset-y-0 left-0 w-1" :class="FLAG_BAR[flagLevel(row.flag_weight)]" />
          <span class="w-6 shrink-0 text-right tabular-nums text-slate-400">{{ index + 1 }}</span>
          <img :src="row.icon_url" :alt="row.name" class="size-7 shrink-0 rounded bg-slate-100 object-cover" loading="lazy">
          <div class="min-w-0 flex-1">
            <p class="flex items-center gap-1 truncate font-medium text-slate-800">
              <LucideIcon :icon="Trophy" class="size-3 shrink-0" :class="trophyTierColor(row.type)" />
              <span class="truncate">{{ row.name }}</span>
              <span v-if="row.psn_group_id !== 'default'" class="shrink-0 rounded bg-slate-100 px-1 text-[10px] font-semibold text-slate-500">DLC</span>
            </p>
            <LocalTime :value="row.earned_at" format="seconds" class="text-[11px] tabular-nums text-slate-500" />
          </div>
          <span v-if="row.gap_seconds != null" class="shrink-0 text-right tabular-nums text-slate-500">+{{ formatDuration(row.gap_seconds) }}</span>
        </li>
      </ol>
    </details>

    <!-- Where the numbers come from, and what they are not. -->
    <footer class="flex items-start gap-2 bg-slate-50/70 px-4 py-3 text-[11px] leading-5 text-slate-500 sm:px-5">
      <LucideIcon :icon="Info" class="mt-0.5 size-3.5 shrink-0" />
      <p>
        <i18n-t v-if="result.model?.status === 'ready'" keypath="playCheck.result.model" scope="global" tag="span">
          <template #count>{{ fmt(result.model.reference_count) }}</template>
          <template #date><LocalTime :value="result.model.built_at" format="day" /></template>
        </i18n-t>
        {{ $t('playCheck.result.disclaimer') }}
      </p>
    </footer>
  </section>
</template>
