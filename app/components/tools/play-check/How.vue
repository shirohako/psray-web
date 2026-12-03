<script setup lang="ts">
import { ChevronDown, Info, TriangleAlert } from 'lucide'

/**
 * How a play check reaches its verdict: the reference model, the three kinds
 * of pattern, how deductions turn into a verdict, and what the check can't
 * tell apart from cheating. A fold set inside the page's top card under the
 * PSN ID input. The page owns `open`: open on the bare tool, closed on a link
 * that names a player, and a check closes it; it lives on the page, so its
 * state holds while the player or game changes.
 *
 * The body slides by animating its grid row between 0fr and 1fr, which needs
 * no measured height; `invisible` (switched at the end of the slide when
 * closing) takes the closed body out of tab order and the accessibility tree.
 * The slide's duration is `PLAY_CHECK_HOW_FOLD_MS`.
 */
const open = defineModel<boolean>('open', { default: true })
const bodyId = useId()
const platinumGoal = fmt(PLAY_CHECK_MIN_PLATINUM)
</script>

<template>
  <div class="mt-5 border-t border-slate-100 pt-4">
    <h2>
      <button
        type="button"
        :aria-expanded="open"
        :aria-controls="bodyId"
        class="flex w-full cursor-pointer items-center gap-2 text-left text-sm font-semibold text-slate-700 transition hover:text-slate-950"
        @click="open = !open"
      >
        <LucideIcon :icon="Info" class="size-4 shrink-0 text-slate-400" />
        <span class="flex-1">{{ $t('playCheck.how.title') }}</span>
        <LucideIcon
          :icon="ChevronDown"
          class="size-4 shrink-0 text-slate-400 transition-transform duration-300 ease-in-out motion-reduce:transition-none"
          :class="{ 'rotate-180': open }"
        />
      </button>
    </h2>

    <div
      :id="bodyId"
      class="grid transition-[grid-template-rows,opacity,visibility] duration-300 ease-in-out motion-reduce:transition-none"
      :class="open ? 'visible grid-rows-[1fr] opacity-100' : 'invisible grid-rows-[0fr] opacity-0'"
    >
      <div class="min-h-0 overflow-hidden">
        <div
          class="pt-5 transition-transform duration-300 ease-in-out motion-reduce:transition-none"
          :class="{ '-translate-y-2': !open }"
        >
          <!-- Three steps. From sm up the body sits beside the number, with a line down
               the numbers; on a phone the number goes on the title's line and the body
               takes the full width under it. -->
          <ol class="space-y-6 sm:space-y-7">
            <li class="relative grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 sm:items-start sm:gap-x-3.5 sm:before:absolute sm:before:top-8 sm:before:-bottom-5 sm:before:left-3 sm:before:w-px sm:before:bg-slate-200">
              <span class="relative grid size-6 shrink-0 place-items-center rounded-full bg-slate-900 text-xs font-semibold text-white">1</span>
              <h3 class="text-sm font-semibold leading-6 text-slate-900">{{ $t('playCheck.how.model.title') }}</h3>
              <div class="col-span-2 mt-1.5 sm:col-span-1 sm:col-start-2 sm:mt-1">
                <p class="text-sm leading-6 text-slate-600">{{ $t('playCheck.how.model.body', { count: platinumGoal }) }}</p>
              </div>
            </li>

            <li class="relative grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 sm:items-start sm:gap-x-3.5 sm:before:absolute sm:before:top-8 sm:before:-bottom-5 sm:before:left-3 sm:before:w-px sm:before:bg-slate-200">
              <span class="relative grid size-6 shrink-0 place-items-center rounded-full bg-slate-900 text-xs font-semibold text-white">2</span>
              <h3 class="text-sm font-semibold leading-6 text-slate-900">{{ $t('playCheck.how.match.title') }}</h3>
              <div class="col-span-2 mt-1.5 sm:col-span-1 sm:col-start-2 sm:mt-1">
                <p class="text-sm leading-6 text-slate-600">{{ $t('playCheck.how.match.body') }}</p>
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

            <li class="relative grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 sm:items-start sm:gap-x-3.5">
              <span class="relative grid size-6 shrink-0 place-items-center rounded-full bg-slate-900 text-xs font-semibold text-white">3</span>
              <h3 class="text-sm font-semibold leading-6 text-slate-900">{{ $t('playCheck.how.score.title') }}</h3>
              <div class="col-span-2 mt-1.5 sm:col-span-1 sm:col-start-2 sm:mt-1">
                <p class="text-sm leading-6 text-slate-600">{{ $t('playCheck.how.score.body') }}</p>
                <!-- The verdict ladder: badge, then the bar it has to clear. Two columns from
                     sm up; on a phone each badge sits over its bar. -->
                <dl class="mt-3 space-y-3 rounded-lg border border-slate-200 p-3 sm:grid sm:grid-cols-[max-content_1fr] sm:items-center sm:gap-x-3 sm:gap-y-2.5 sm:space-y-0">
                  <!-- sm:space-y-0: in the grid the badge is a cell, and space-y's bottom margin on it
                       would lift it off the centre line of its row by half the gap. -->
                  <div v-for="verdict in PLAY_CHECK_VERDICT_ORDER" :key="verdict" class="space-y-1 sm:space-y-0 sm:contents">
                    <dt
                      class="inline-flex items-center gap-1 justify-self-start rounded-md px-2 py-0.5 text-xs font-semibold ring-1 ring-inset"
                      :class="PLAY_CHECK_VERDICT_LOOKS[verdict].badge"
                    >
                      <LucideIcon :icon="PLAY_CHECK_VERDICT_LOOKS[verdict].icon" class="size-3.5" />
                      {{ $t(`playCheck.verdict.${verdict}.label`) }}
                    </dt>
                    <dd class="text-[13px] leading-5 text-slate-600">{{ $t(`playCheck.how.thresholds.${verdict}`) }}</dd>
                  </div>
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
        </div>
      </div>
    </div>
  </div>
</template>
