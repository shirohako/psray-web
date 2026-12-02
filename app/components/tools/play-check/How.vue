<script setup lang="ts">
import { ChevronRight, Info, TriangleAlert } from 'lucide'

/**
 * How a play check reaches its verdict: the reference model, the three kinds
 * of pattern, how deductions turn into a verdict, and what the check can't
 * tell apart from cheating. A fold that starts open, set inside the page's
 * top card under the PSN ID input; it lives on the page, so closing it holds
 * while the player or game changes.
 */
const platinumGoal = fmt(PLAY_CHECK_MIN_PLATINUM)
</script>

<template>
  <details open class="group/how mt-5 border-t border-slate-100 pt-4">
    <summary class="flex cursor-pointer list-none items-center gap-2 text-slate-700 transition hover:text-slate-950 [&::-webkit-details-marker]:hidden">
      <LucideIcon :icon="Info" class="size-4 shrink-0 text-slate-400" />
      <h2 class="flex-1 text-sm font-semibold">{{ $t('playCheck.how.title') }}</h2>
      <LucideIcon :icon="ChevronRight" class="size-4 shrink-0 text-slate-400 transition group-open/how:rotate-90" />
    </summary>

    <!-- Three steps, joined by a line down the numbers. -->
    <ol class="mt-5 space-y-7">
      <li class="relative flex gap-3.5 before:absolute before:top-8 before:-bottom-5 before:left-3 before:w-px before:bg-slate-200">
        <span class="relative grid size-6 shrink-0 place-items-center rounded-full bg-slate-900 text-xs font-semibold text-white">1</span>
        <div class="min-w-0 flex-1">
          <h3 class="text-sm font-semibold leading-6 text-slate-900">{{ $t('playCheck.how.model.title') }}</h3>
          <p class="mt-1 text-sm leading-6 text-slate-600">{{ $t('playCheck.how.model.body', { count: platinumGoal }) }}</p>
        </div>
      </li>

      <li class="relative flex gap-3.5 before:absolute before:top-8 before:-bottom-5 before:left-3 before:w-px before:bg-slate-200">
        <span class="relative grid size-6 shrink-0 place-items-center rounded-full bg-slate-900 text-xs font-semibold text-white">2</span>
        <div class="min-w-0 flex-1">
          <h3 class="text-sm font-semibold leading-6 text-slate-900">{{ $t('playCheck.how.match.title') }}</h3>
          <p class="mt-1 text-sm leading-6 text-slate-600">{{ $t('playCheck.how.match.body') }}</p>
          <ul class="mt-3 grid gap-2.5 sm:grid-cols-3">
            <li v-for="dimension in PLAY_CHECK_DIMENSIONS" :key="dimension" class="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <p class="flex items-center gap-2 text-[13px] font-semibold text-slate-800">
                <span class="grid size-6 shrink-0 place-items-center rounded-md bg-white text-slate-600 shadow-sm ring-1 ring-slate-200">
                  <LucideIcon :icon="PLAY_CHECK_DIMENSION_ICONS[dimension]" class="size-3.5" />
                </span>
                {{ $t(`playCheck.dimensions.${dimension}.name`) }}
              </p>
              <p class="mt-2 text-xs leading-5 text-slate-600">{{ $t(`playCheck.dimensions.${dimension}.hint`) }}</p>
            </li>
          </ul>
        </div>
      </li>

      <li class="flex gap-3.5">
        <span class="grid size-6 shrink-0 place-items-center rounded-full bg-slate-900 text-xs font-semibold text-white">3</span>
        <div class="min-w-0 flex-1">
          <h3 class="text-sm font-semibold leading-6 text-slate-900">{{ $t('playCheck.how.score.title') }}</h3>
          <p class="mt-1 text-sm leading-6 text-slate-600">{{ $t('playCheck.how.score.body') }}</p>
          <!-- The verdict ladder: badge, then the bar it has to clear. -->
          <dl class="mt-3 grid grid-cols-[max-content_1fr] items-center gap-x-3 gap-y-2.5 rounded-lg border border-slate-200 p-3">
            <template v-for="verdict in PLAY_CHECK_VERDICT_ORDER" :key="verdict">
              <dt
                class="inline-flex items-center gap-1 justify-self-start rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset"
                :class="PLAY_CHECK_VERDICT_LOOKS[verdict].badge"
              >
                <LucideIcon :icon="PLAY_CHECK_VERDICT_LOOKS[verdict].icon" class="size-3.5" />
                {{ $t(`playCheck.verdict.${verdict}.label`) }}
              </dt>
              <dd class="text-[13px] leading-5 text-slate-600">{{ $t(`playCheck.how.thresholds.${verdict}`) }}</dd>
            </template>
          </dl>
        </div>
      </li>
    </ol>

    <!-- What the check can't judge, or can mistake for cheating. -->
    <div class="mt-6 rounded-lg border border-amber-100 bg-amber-50/60 px-4 py-3.5">
      <h3 class="flex items-center gap-1.5 text-sm font-semibold text-amber-800">
        <LucideIcon :icon="TriangleAlert" class="size-4" />
        {{ $t('playCheck.how.caveats.title') }}
      </h3>
      <ul class="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-6 text-slate-700 marker:text-amber-400">
        <li>{{ $t('playCheck.how.caveats.saveImport') }}</li>
        <li>{{ $t('playCheck.how.caveats.playstyle') }}</li>
      </ul>
    </div>
  </details>
</template>
