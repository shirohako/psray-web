<script setup lang="ts">
import { ArrowRightLeft, ChevronRight, CircleSlash, Info, TriangleAlert, Trophy } from 'lucide'
import type { PlayCheckHint, PlayCheckResult } from '~/services/playCheck'

/**
 * A play check result: the verdict and how it was reached (three evidence
 * dimensions, the strongest evidence), save-import hints, and the player's
 * trophy timeline with the trophies the evidence names marked. A result the
 * API couldn't score (`status` other than `ok`) shows why instead.
 */
const props = defineProps<{ result: PlayCheckResult }>()

const { locale, t } = useI18n()

/**
 * How many whole days before this edition the other one was started (0: the
 * same day), or null when it wasn't started first. Only then could an
 * imported save explain early trophies here.
 */
function headStart(hint: PlayCheckHint): number | null {
  const here = props.result.progress?.first_earned_at
  if (!hint.first_earned_at || !here) return null
  const ms = Date.parse(here) - Date.parse(hint.first_earned_at)
  return ms > 0 ? Math.floor(ms / 86_400_000) : null
}

const hints = computed(() => props.result.hints.map(hint => ({ ...hint, headStart: headStart(hint) })))

const headStartLabel = (days: number) => (days === 0
  ? t('playCheck.hint.earlier')
  : t(`playCheck.hint.earlierDays.${days === 1 ? 'one' : 'other'}`, { count: fmt(days) }))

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

/**
 * The reference platinum holders' total deductions at a few shares, and
 * whether this player's total is above each: the comparison the verdict rests on.
 */
const distribution = computed(() => {
  const quantiles = props.result.model?.score_quantiles
  const score = scored.value?.score
  if (!quantiles || score == null) return []
  return quantiles
    .filter(item => PLAY_CHECK_SCORE_SHARES.includes(item.share))
    .map(item => ({ ...item, above: score > item.score }))
})
const shareLabel = (share: number) => (share >= 1 ? t('playCheck.result.distribution.max') : sharePercent(share, locale.value))

/**
 * Width classes for a cover slot: PS5 art is square, older art landscape
 * (the shapes TrophySetImage expects), so a square cover gets no empty sides.
 */
const coverWidth = (platform: string[], square: string, wide: string) => (platform.includes('PS5') ? square : wide)

const hiddenEvidence = computed(() => Math.max(0, (scored.value?.evidence_total ?? 0) - (scored.value?.evidence?.length ?? 0)))
const flaggedCount = computed(() => props.result.timeline.filter(row => row.flag_weight != null).length)

const FLAG_ROW = { none: '', weak: 'bg-amber-50/60', strong: 'bg-rose-50/50' } as const
const FLAG_BAR = { none: 'bg-transparent', weak: 'bg-amber-400', strong: 'bg-rose-400' } as const
</script>

<template>
  <section class="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
    <!-- Game and player, over a blurred wash of the cover. -->
    <header class="relative overflow-hidden border-b border-slate-100">
      <div class="pointer-events-none absolute inset-0" aria-hidden="true">
        <img :src="result.trophy_set.icon_url" alt="" class="size-full scale-150 object-cover opacity-30 blur-3xl saturate-150">
        <div class="absolute inset-0 bg-linear-to-r from-white via-white/80 to-white/50" />
      </div>
      <!-- The game on the left, the player on the right; on a phone the player drops below. -->
      <div class="relative flex flex-col gap-3.5 p-4 sm:flex-row sm:items-center sm:gap-6 sm:p-5">
        <div class="flex min-w-0 flex-1 items-center gap-3.5 sm:gap-5">
          <AppLink
            :to="`/trophies/${result.trophy_set.id}`"
            class="relative flex h-14 shrink-0 items-center justify-center drop-shadow-md transition hover:-translate-y-0.5 sm:h-20"
            :class="coverWidth(result.trophy_set.platform, 'w-14 sm:w-20', 'w-24 sm:w-36')"
          >
            <TrophySetImage :src="result.trophy_set.icon_url" :alt="result.trophy_set.name" :platform="result.trophy_set.platform" />
          </AppLink>
          <div class="min-w-0 flex-1">
            <AppLink
              :to="`/trophies/${result.trophy_set.id}`"
              class="line-clamp-2 text-base font-semibold leading-6 text-slate-900 hover:underline sm:text-lg sm:leading-7"
            >
              {{ result.trophy_set.name }}
            </AppLink>
            <!-- Platform, then the PSN trophy list ID (NPWR…). -->
            <div class="mt-1.5 flex flex-wrap gap-1.5">
              <span
                v-for="platform in result.trophy_set.platform"
                :key="platform"
                class="inline-flex h-5 items-center rounded-md px-1.5 text-[11px] font-bold leading-none"
                :class="platformBadgeClass(platform)"
              >{{ platformLabel(platform) }}</span>
              <span
                class="inline-flex h-5 items-center rounded-md bg-white/80 px-1.5 font-mono text-[11px] leading-none text-slate-500 ring-1 ring-inset ring-slate-200"
                title="NP Communication ID"
              >{{ result.trophy_set.np_communication_id }}</span>
            </div>
          </div>
        </div>

        <!-- The player: who, how far, and whether they have the platinum. -->
        <AppLink
          :to="`/p/${result.user.psnid}`"
          class="group/player flex shrink-0 items-center gap-3 rounded-lg bg-white/75 py-2.5 pr-4 pl-2.5 ring-1 ring-inset ring-slate-200/80 backdrop-blur-sm transition hover:bg-white hover:ring-slate-300 sm:min-w-48"
        >
          <UserAvatar :psnid="result.user.psnid" :src="result.user.avatar_url" class="size-10 shadow-sm ring-2 ring-white" />
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm font-semibold leading-5 text-slate-900 group-hover/player:underline">{{ result.user.psnid }}</p>
            <p v-if="result.progress" class="mt-1 text-xs text-slate-500">
              {{ $t('trophy.item.progress') }}
              <span class="font-semibold tabular-nums text-slate-900">{{ result.progress.progress }}%</span>
            </p>
          </div>
          <!-- Platinum in a column of its own: the cup, its name under it. -->
          <div
            v-if="result.progress?.earned_platinum"
            class="flex shrink-0 flex-col items-center gap-0.5 border-l border-slate-200/80 pl-3.5"
          >
            <ToolsPlayCheckPlatinum class="size-7 drop-shadow-sm" />
            <span class="text-[11px] font-semibold leading-4 text-cyan-700">{{ $t('trophy.tier.platinum') }}</span>
          </div>
        </AppLink>
      </div>
    </header>

    <!-- A game that carries over saves, scored only because the reader asked (the list's
         switch): say up front that a carried-over save almost always stands out. -->
    <div v-if="scored && result.save_import" class="border-b border-slate-100 p-4 sm:px-5">
      <div class="flex gap-2.5 rounded-lg bg-amber-50 px-3.5 py-3 text-sm leading-6 text-amber-900 ring-1 ring-inset ring-amber-200">
        <LucideIcon :icon="TriangleAlert" class="mt-1 size-4 shrink-0 text-amber-600" />
        <div class="min-w-0">
          <p>{{ $t('playCheck.saveImportNotice') }}</p>
          <AppLink
            v-if="result.save_transfer"
            :to="`/tools/save-transfer#${saveTransferAnchor(result.save_transfer.id)}`"
            class="mt-1 inline-flex items-center gap-1 text-xs font-medium text-sky-700 hover:underline"
          >
            <LucideIcon :icon="ArrowRightLeft" class="size-3.5" />{{ $t('playCheck.saveTransferLink') }}
          </AppLink>
        </div>
      </div>
    </div>

    <!-- Not scored: say why. -->
    <div v-if="!scored" class="flex items-start gap-3 border-b border-slate-100 p-4 text-sm leading-6 text-slate-600">
      <LucideIcon :icon="CircleSlash" class="mt-1 size-4 shrink-0 text-slate-400" />
      <div>
        <p>{{ $t(`playCheck.status.${result.status}`, { count: fmt(PLAY_CHECK_MIN_PLATINUM) }) }}</p>
        <!-- Not scored because a save from the other generation pops this list: link to how. -->
        <AppLink
          v-if="result.status === 'save_import' && result.save_transfer"
          :to="`/tools/save-transfer#${saveTransferAnchor(result.save_transfer.id)}`"
          class="mt-1 inline-flex items-center gap-1 text-xs font-medium text-sky-700 hover:underline"
        >
          <LucideIcon :icon="ArrowRightLeft" class="size-3.5" />{{ $t('playCheck.saveTransferLink') }}
        </AppLink>
      </div>
    </div>

    <!-- Verdict, then the three verdicts as a scale showing where the player is -->
    <div v-else class="space-y-4 border-b border-slate-100 p-4 sm:p-5">
      <!-- Icon and verdict on one line, the total deduction at its right end; on a phone
           the description takes the full width under them, from sm up the total spans both lines. -->
      <div class="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3">
        <span class="flex size-9 shrink-0 items-center justify-center rounded-full ring-1 ring-inset sm:row-span-2 sm:size-10 sm:self-start" :class="look!.badge">
          <LucideIcon :icon="look!.icon" class="size-5" />
        </span>
        <p class="text-lg font-semibold leading-7" :class="look!.heading">{{ $t(`playCheck.verdict.${scored.verdict}.label`) }}</p>
        <div class="col-start-3 row-start-1 pl-2 text-right sm:row-span-2 sm:pl-4">
          <p class="text-[11px] leading-4 font-medium text-slate-500 sm:text-xs">{{ $t('playCheck.result.total') }}</p>
          <p class="mt-1 text-2xl leading-none font-bold tabular-nums sm:text-3xl" :class="look!.heading">{{ formatTotal(scored.score ?? 0) }}</p>
        </div>
        <p class="col-span-3 mt-1.5 text-sm leading-6 text-slate-600 sm:col-span-1 sm:col-start-2 sm:mt-0">{{ $t(`playCheck.verdict.${scored.verdict}.description`) }}</p>
      </div>
      <ToolsPlayCheckScale
        :verdict="scored.verdict!"
        :score="scored.score ?? 0"
        :percentile="scored.percentile ?? 0"
        :quantiles="result.model?.score_quantiles ?? []"
      />
    </div>

    <!-- Other editions the player has progress on: maybe an imported save.
         Right after the verdict (or why there is none): the answer comes
         first, then what may explain early trophies. -->
    <div v-if="hints.length" class="border-b border-slate-100 p-4 sm:px-5">
      <div class="overflow-hidden rounded-lg ring-1 ring-sky-200">
        <!-- What this is about, and why it matters. The drawing and title share a
             line; on a phone the note takes the full width under them. -->
        <div class="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 bg-sky-50 px-3.5 py-3 sm:gap-x-3.5 sm:px-4">
          <ToolsPlayCheckArt kind="editions" size="size-10 sm:size-12 sm:row-span-2" />
          <p class="text-sm font-semibold leading-5 text-sky-950 sm:self-end">{{ $t('playCheck.hint.title') }}</p>
          <p class="col-span-2 mt-2 text-xs leading-5 text-sky-900/75 sm:col-span-1 sm:col-start-2 sm:mt-0.5 sm:self-start">{{ $t('playCheck.hint.note') }}</p>
        </div>
        <!-- One row per edition, laid out like the game list: cover, name, progress, then when it started. -->
        <ul class="divide-y divide-sky-100 border-t border-sky-200 bg-white">
          <!-- Phones: cover and name on the first line, then progress and the start date
               across the full width. From sm up: cover, name over progress, and the start
               date in a column on the right. -->
          <li
            v-for="hint in hints"
            :key="hint.trophy_set.id"
            class="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2.5 px-3.5 py-3 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-x-4 sm:gap-y-1.5 sm:px-4"
          >
            <AppLink
              :to="`/trophies/${hint.trophy_set.id}`"
              class="relative col-start-1 row-start-1 flex h-10 shrink-0 items-center justify-center sm:row-span-2 sm:h-11"
              :class="coverWidth(hint.trophy_set.platform, 'w-10 sm:w-11', 'w-16 sm:w-20')"
            >
              <TrophySetImage :src="hint.trophy_set.icon_url" :alt="hint.trophy_set.name" :platform="hint.trophy_set.platform" />
            </AppLink>
            <!-- Badge then name in the markup; on a phone they stack with the name on top. -->
            <div class="col-start-2 row-start-1 flex min-w-0 flex-col-reverse items-start gap-1 sm:flex-row sm:items-center sm:gap-1.5 sm:self-end">
              <span
                v-for="platform in hint.trophy_set.platform"
                :key="platform"
                class="inline-flex h-4 shrink-0 items-center rounded px-1.5 text-[10px] font-bold leading-none"
                :class="platformBadgeClass(platform)"
              >{{ platformLabel(platform) }}</span>
              <AppLink :to="`/trophies/${hint.trophy_set.id}`" class="line-clamp-2 text-sm font-medium leading-5 text-slate-900 hover:underline sm:line-clamp-1">{{ hint.trophy_set.name }}</AppLink>
            </div>
            <div class="col-span-2 col-start-1 row-start-2 flex items-center gap-2 sm:col-span-1 sm:col-start-2 sm:self-start">
              <span class="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 sm:max-w-36">
                <span class="block h-full rounded-full bg-sky-500" :style="{ width: `${hint.progress}%` }" />
              </span>
              <span class="shrink-0 text-xs font-semibold tabular-nums text-slate-900">{{ hint.progress }}%</span>
            </div>
            <div
              v-if="hint.first_earned_at"
              class="col-span-2 col-start-1 row-start-3 flex items-center justify-between gap-3 sm:col-span-1 sm:col-start-3 sm:row-span-2 sm:row-start-1 sm:block sm:text-right"
            >
              <div>
                <p class="text-[11px] leading-4 text-slate-400">{{ $t('playCheck.hint.firstEarned') }}</p>
                <LocalTime :value="hint.first_earned_at" format="day" class="block text-xs font-medium leading-5 tabular-nums text-slate-700" />
              </div>
              <span v-if="hint.headStart != null" class="inline-flex shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold leading-4 text-amber-800 sm:mt-1">
                {{ headStartLabel(hint.headStart) }}
              </span>
            </div>
          </li>
        </ul>
      </div>
    </div>

    <template v-if="scored">
      <!-- The platinum holders' own totals, with the shares this player is above shaded. -->
      <div v-if="distribution.length" class="border-b border-slate-100 p-4 sm:p-5">
        <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h2 class="text-sm font-semibold text-slate-900">{{ $t('playCheck.result.distribution.title') }}</h2>
          <p class="text-xs text-slate-500">
            <i18n-t keypath="playCheck.result.distribution.player" scope="global" tag="span">
              <template #score><span class="font-semibold tabular-nums" :class="look!.text">{{ formatTotal(scored.score ?? 0) }}</span></template>
            </i18n-t>
          </p>
        </div>
        <!-- Phones: the same table turned on its side (shares down), the player's total last. -->
        <div class="mt-3 overflow-hidden rounded-lg border border-slate-200 sm:hidden">
          <table class="w-full border-collapse text-xs tabular-nums">
            <thead class="bg-slate-50">
              <tr>
                <th scope="col" class="border-r border-slate-200 px-3 py-2 text-left font-medium text-slate-500">{{ $t('playCheck.result.distribution.share') }}</th>
                <th scope="col" class="px-3 py-2 text-right font-medium text-slate-500">{{ $t('playCheck.result.distribution.atMost') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in distribution" :key="item.share" class="border-t border-slate-200">
                <th scope="row" class="border-r border-slate-200 px-3 py-2 text-left font-semibold text-slate-600">{{ shareLabel(item.share) }}</th>
                <td class="px-3 py-2 text-right text-sm font-semibold" :class="item.above ? look!.badge : 'text-slate-800'">{{ formatTotal(item.score) }}</td>
              </tr>
              <tr class="border-t-2 border-slate-200 bg-slate-50/70">
                <th scope="row" class="border-r border-slate-200 px-3 py-2.5 text-left font-semibold text-slate-900">{{ $t('playCheck.result.distribution.you') }}</th>
                <td class="px-3 py-2.5 text-right text-base font-bold" :class="look!.text">{{ formatTotal(scored.score ?? 0) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <!-- From sm up: a bordered table, shares across, the row headers shaded. -->
        <div class="mt-3 hidden overflow-x-auto rounded-lg border border-slate-200 sm:block">
          <table class="w-full border-collapse text-center text-xs tabular-nums">
            <thead class="bg-slate-50">
              <tr>
                <th scope="col" class="border-r border-slate-200 px-3 py-2 text-left font-medium whitespace-nowrap text-slate-500">
                  {{ $t('playCheck.result.distribution.share') }}
                </th>
                <th
                  v-for="item in distribution"
                  :key="item.share"
                  scope="col"
                  class="border-r border-slate-200 px-2 py-2 font-semibold whitespace-nowrap text-slate-600 last:border-r-0"
                >
                  {{ shareLabel(item.share) }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr class="border-t border-slate-200">
                <th scope="row" class="border-r border-slate-200 bg-slate-50 px-3 py-2.5 text-left font-medium whitespace-nowrap text-slate-500">
                  {{ $t('playCheck.result.distribution.atMost') }}
                </th>
                <td
                  v-for="item in distribution"
                  :key="item.share"
                  class="border-r border-slate-200 px-2 py-2.5 text-sm font-semibold last:border-r-0"
                  :class="item.above ? look!.badge : 'text-slate-800'"
                >
                  {{ formatTotal(item.score) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-if="distribution.some(item => item.above)" class="mt-2 text-[11px] leading-4 text-slate-400">{{ $t('playCheck.result.distribution.note') }}</p>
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
            :number="index + 1"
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
          v-for="row in result.timeline"
          :key="row.id"
          class="relative flex items-center gap-3 py-1.5 pr-4 pl-5 text-xs sm:pr-5"
          :class="FLAG_ROW[flagLevel(row.flag_weight)]"
        >
          <span class="absolute inset-y-0 left-0 w-1" :class="FLAG_BAR[flagLevel(row.flag_weight)]" />
          <!-- The trophy's number in the set, as on the trophy page (PSN's 0-based id + 1). -->
          <span class="w-8 shrink-0 text-right font-semibold tabular-nums text-slate-400">#{{ row.psn_trophy_id + 1 }}</span>
          <img :src="row.icon_url" :alt="row.name" class="size-7 shrink-0 rounded bg-slate-100 object-cover" loading="lazy">
          <div class="min-w-0 flex-1">
            <p class="flex items-center gap-1 truncate font-medium text-slate-800">
              <LucideIcon :icon="Trophy" class="size-3 shrink-0" :class="trophyTierColor(row.type)" />
              <span class="truncate">{{ row.name }}</span>
              <span v-if="row.psn_group_id !== 'default'" class="shrink-0 rounded bg-slate-100 px-1 text-[10px] font-semibold text-slate-500">DLC</span>
            </p>
            <p v-if="row.detail" class="text-[11px] leading-4 text-slate-600">{{ row.detail }}</p>
            <LocalTime :value="row.earned_at" format="seconds" class="block text-[11px] tabular-nums text-slate-400" />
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
          <template #version>{{ result.model.version }}</template>
          <template #date><LocalTime :value="result.model.built_at" format="day" /></template>
        </i18n-t>
        {{ $t('playCheck.result.disclaimer') }}
      </p>
    </footer>
  </section>
</template>
