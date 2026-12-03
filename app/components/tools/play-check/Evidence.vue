<script setup lang="ts">
import { Trophy } from 'lucide'
import type { PlayCheckEvidence } from '~/services/playCheck'

/**
 * One piece of evidence: the pattern the player broke, in a sentence built
 * from its numbers (`playCheck.evidence.<kind>`), and the trophies it names
 * with their descriptions.
 */
const props = defineProps<{
  evidence: PlayCheckEvidence
  baseTrophies: number
  /** Its place in the list, from 1, so the items can be counted and referred to. */
  number: number
}>()

const { locale } = useI18n()

const share = computed(() => sharePercent(props.evidence.share, locale.value))
const names = computed(() => props.evidence.trophies.map(trophy => trophy.name))

/** An order pair usually unlocked within a minute reads "almost always together", not "0 s apart". */
const keypath = computed(() => (props.evidence.kind === 'order' && props.evidence.expected < 60
  ? 'playCheck.evidence.orderTogether'
  : `playCheck.evidence.${props.evidence.kind}`))
</script>

<template>
  <li class="space-y-2 px-4 py-3 sm:px-5">
    <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
      <span class="inline-grid h-5 min-w-5 place-items-center rounded-md bg-slate-900 px-1 font-semibold tabular-nums text-white">{{ number }}</span>
      <span class="inline-flex h-5 items-center rounded border border-slate-200 bg-slate-50 px-1.5 font-medium text-slate-600">
        {{ $t(`playCheck.dimensions.${evidence.dimension}.name`) }}
      </span>
      <Tooltip v-if="evidence.hard" :content="$t('playCheck.result.impossibleHint')">
        <span class="inline-flex h-5 items-center rounded bg-rose-50 px-1.5 font-semibold text-rose-500 ring-1 ring-rose-200/70 ring-inset">
          {{ $t('playCheck.result.impossible') }}
        </span>
      </Tooltip>
      <span class="ml-auto font-semibold tabular-nums" :class="evidence.weight >= 3 ? 'text-rose-500' : 'text-amber-600'">
        −{{ formatPoints(evidence.weight) }}
      </span>
    </div>

    <i18n-t :keypath="keypath" scope="global" tag="p" class="text-sm leading-6 text-slate-700">
      <template #first><span class="font-medium text-slate-900">{{ names[0] }}</span></template>
      <template #second><span class="font-medium text-slate-900">{{ names[1] }}</span></template>
      <template #share><span class="font-medium tabular-nums">{{ share }}</span></template>
      <template #observed><span class="font-medium tabular-nums">{{ evidence.kind.startsWith('position') ? evidence.observed : formatDuration(evidence.observed) }}</span></template>
      <template #expected><span class="tabular-nums">{{ evidence.kind.startsWith('position') ? evidence.expected : formatDuration(evidence.expected) }}</span></template>
      <template #total>{{ baseTrophies }}</template>
    </i18n-t>

    <ul v-if="evidence.trophies.length" class="grid gap-2 sm:grid-cols-2">
      <li
        v-for="trophy in evidence.trophies"
        :key="trophy.id"
        class="flex min-w-0 items-start gap-2.5 rounded-md border border-slate-100 bg-slate-50/70 p-2"
      >
        <img :src="trophy.icon_url" :alt="trophy.name" class="size-10 shrink-0 rounded bg-slate-100 object-cover" loading="lazy">
        <div class="min-w-0 flex-1 text-xs">
          <p class="flex items-center gap-1 font-medium text-slate-800">
            <LucideIcon :icon="Trophy" class="size-3 shrink-0" :class="trophyTierColor(trophy.type)" />
            <span class="truncate">{{ trophy.name }}</span>
          </p>
          <p v-if="trophy.detail" class="mt-0.5 leading-5 text-slate-600">{{ trophy.detail }}</p>
          <LocalTime :value="trophy.earned_at" format="seconds" class="mt-0.5 block text-[11px] tabular-nums text-slate-500" />
        </div>
      </li>
    </ul>
  </li>
</template>
