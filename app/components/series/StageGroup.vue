<script setup lang="ts">
import { ChevronDown } from 'lucide'
import type { SeriesEntryProgress, SeriesStage, StageState } from '~/services/series'
import { orderStageEntries, visibleEntryCount } from '~/utils/series'

/**
 * One stage in the series list: a header row (progress marker, box art, number
 * and year, name, the player's state) over its versions, one hairline row
 * each. Stages sit together in one card, divided by rules. Only the first few
 * versions show (for a player, everything they played); the rest unfold in place.
 */
const props = defineProps<{
  stage: SeriesStage
  /** The player's state of this stage; absent for guests. */
  state?: { state: StageState; best: number }
  progress: Map<number, SeriesEntryProgress>
  psnid?: string
}>()

const { t } = useI18n()

const open = ref(false)
const entries = computed(() => orderStageEntries(props.stage.entries, props.progress))
const visible = computed(() => visibleEntryCount(props.stage.entries, props.progress))
const head = computed(() => entries.value.slice(0, visible.value))
const rest = computed(() => entries.value.slice(visible.value))
const eyebrow = computed(() => [
  props.stage.kind === 'side' ? t('series.detail.side') : t('series.detail.stage', { n: props.stage.number }),
  props.stage.release_date?.slice(0, 4),
].filter(Boolean).join(' · '))
// For a player, art of a stage they never played is faded out.
const unplayed = computed(() => props.state?.state === 'none')
const coverFailed = ref(false)

const CHIP: Record<StageState, string> = {
  complete: 'bg-cyan-50 text-cyan-700 ring-cyan-200',
  platinum: 'bg-white text-cyan-700 ring-cyan-300',
  started: 'bg-slate-100 text-slate-700 ring-slate-200',
  none: 'bg-white text-slate-400 ring-slate-200',
}

watch(() => props.psnid, () => { open.value = false })
watch(() => props.stage.cover?.url, () => { coverFailed.value = false })
</script>

<template>
  <li class="border-t border-slate-200 first:border-t-0">
    <header class="flex items-center gap-3 border-b border-slate-100 bg-slate-50/80 px-3 py-2.5 sm:px-4">
      <SeriesStageNode :label="stage.number" :state="state?.state ?? 'guest'" :best="state?.best" />
      <img
        v-if="stage.cover && !coverFailed"
        :src="stage.cover.url"
        :srcset="stage.cover.srcset ?? undefined"
        sizes="30px"
        alt=""
        loading="lazy"
        decoding="async"
        class="h-10 w-[30px] shrink-0 rounded object-cover shadow-sm ring-1 ring-black/5 transition"
        :class="unplayed ? 'opacity-55 grayscale' : ''"
        :style="stage.cover.color ? { backgroundColor: stage.cover.color } : undefined"
        @error="coverFailed = true"
      />
      <div class="min-w-0 flex-1">
        <p class="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 tabular-nums">{{ eyebrow }}</p>
        <h3 class="mt-0.5 text-sm font-semibold leading-snug text-slate-900">{{ stage.name }}</h3>
      </div>
      <span class="hidden shrink-0 text-xs text-slate-500 tabular-nums sm:inline">{{ $t('series.detail.versions', stage.entries.length) }}</span>
      <span
        v-if="state"
        class="inline-flex h-5 shrink-0 items-center rounded-full px-2 text-[11px] font-semibold ring-1 ring-inset"
        :class="CHIP[state.state]"
      >{{ $t(`series.state.${state.state}`) }}</span>
    </header>

    <div class="divide-y divide-slate-100">
      <SeriesEntryRow v-for="entry in head" :key="entry.id" :entry="entry" :psnid="psnid" :progress="progress.get(entry.id)" />
    </div>

    <template v-if="rest.length">
      <!-- Unfolds by animating the grid row from 0fr to 1fr, so the height follows the content. -->
      <div class="grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none" :class="open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'">
        <div class="divide-y divide-slate-100 overflow-hidden" :class="open ? 'border-t border-slate-100' : ''" :inert="!open">
          <SeriesEntryRow v-for="entry in rest" :key="entry.id" :entry="entry" :psnid="psnid" :progress="progress.get(entry.id)" />
        </div>
      </div>
      <button
        type="button"
        class="flex w-full items-center gap-1.5 border-t border-slate-100 py-2 pl-3 pr-4 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900 sm:pl-[58px]"
        :aria-expanded="open"
        @click="open = !open"
      >
        {{ open ? $t('series.detail.showLess') : $t('series.detail.showMore', rest.length) }}
        <LucideIcon :icon="ChevronDown" class="size-3.5 transition-transform duration-300" :class="open ? 'rotate-180' : ''" />
      </button>
    </template>
  </li>
</template>
