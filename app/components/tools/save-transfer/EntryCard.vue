<script setup lang="ts">
import { BadgeCheck, ChevronDown, Globe } from 'lucide'
import type { SaveTransferGeneration } from '~/services/saveTransfers'
import type { SaveTransferRow } from '~/utils/saveTransfer'

/**
 * One game on the save transfer tool, drawn as a route: the PS4 list on the
 * left, the PS5 list on the right, and between them one arrow per direction a
 * save can go, labelled with what happens (dashed when the trophies have to be
 * earned again). Above it the title and whether an admin has confirmed the
 * entry (green, else grey); below it caveats as tags and a short note. Each
 * cover links to its most-owned trophy list; a side with regional lists gets a
 * "+N regional lists" menu linking to every one of them.
 * `highlight` rings the card (an anchor link from Play Check).
 */
const props = defineProps<{
  entry: SaveTransferRow
  highlight?: boolean
}>()

const { t, locale } = useI18n()

/** Directions that work, PS4 → PS5 first. A PS5 → PS4 arrow points left. */
const lanes = computed(() => (['to_ps5', 'to_ps4'] as const)
  .filter(key => props.entry[key] !== null)
  .map(key => ({ key, tier: props.entry[key]!, leftward: key === 'to_ps4' })))
const note = computed(() => saveTransferNote(props.entry.notes, locale.value))
const noteOpen = ref(false)

// The note is cut at two lines; "more" only shows when that actually hides
// something. Measured in the browser (and again when the card resizes), since
// how much fits depends on the card's width and the script.
const noteEl = ref<HTMLElement | null>(null)
const noteClamped = ref(false)
function measureNote() {
  const el = noteEl.value
  if (el && !noteOpen.value) noteClamped.value = el.scrollHeight > el.clientHeight + 1
}
let noteObserver: ResizeObserver | undefined
watch(noteEl, (el, old) => {
  if (old) noteObserver?.unobserve(old)
  if (!el) return
  noteObserver ??= new ResizeObserver(measureNote)
  noteObserver.observe(el)
}, { flush: 'post' })
watch(note, () => nextTick(measureNote))
onBeforeUnmount(() => noteObserver?.disconnect())

const confirmedHint = computed(() => (props.entry.verified ? 'saveTransfer.entry.confirmed.yes' : 'saveTransfer.entry.confirmed.no'))

const label = (generation: SaveTransferGeneration) => generation === 'ps5' ? 'PS5' : 'PS4'
const version = (generation: SaveTransferGeneration) => t('saveTransfer.entry.version', { platform: label(generation) })
/** The side's cover: its most-owned list. */
const lead = (generation: SaveTransferGeneration) => props.entry.sides[generation][0] ?? null
const column = { ps4: 'col-start-1', ps5: 'col-start-3' } as const
</script>

<template>
  <article
    :id="saveTransferAnchor(entry.id)"
    class="flex scroll-mt-20 flex-col gap-3 rounded-lg border border-slate-200 bg-white p-3 shadow-sm transition sm:p-3.5"
    :class="{ 'ring-2 ring-sky-400': highlight }"
  >
    <!-- Title, and whether an admin has confirmed it. -->
    <div class="flex items-start justify-between gap-2.5">
      <div class="min-w-0">
        <h3 class="truncate text-sm font-semibold text-slate-900">{{ entry.title }}</h3>
        <p v-if="entry.original_title && entry.original_title !== entry.title" class="truncate text-xs text-slate-500">{{ entry.original_title }}</p>
      </div>
      <Tooltip :content="$t(confirmedHint)">
        <span
          class="inline-flex h-5.5 shrink-0 cursor-default items-center gap-1 rounded-md px-1.5 text-[11px] font-medium ring-1 ring-inset"
          :class="entry.verified ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-slate-50 text-slate-500 ring-slate-200'"
          :aria-label="$t(confirmedHint)"
        >
          <LucideIcon :icon="BadgeCheck" class="size-3" />{{ $t('saveTransfer.entry.confirmed.label') }}
        </span>
      </Tooltip>
    </div>

    <!--
      The route: PS4 cover, one arrow per direction, PS5 cover; each version's
      name (and its other regional lists) under its cover. A side without a
      list (rare) keeps its place empty.
    -->
    <div class="grid grid-cols-[5rem_minmax(0,1fr)_5rem] items-center gap-x-2 gap-y-1.5 sm:grid-cols-[6.5rem_minmax(0,1fr)_6.5rem]">
      <template v-for="generation in (['ps4', 'ps5'] as const)" :key="generation">
        <AppLink
          v-if="lead(generation)"
          :to="`/trophies/${lead(generation)!.id}`"
          class="relative row-start-1 flex h-11 items-center justify-center transition hover:-translate-y-0.5 sm:h-14.5"
          :class="column[generation]"
        >
          <TrophySetImage :src="lead(generation)!.icon_url" :alt="`${entry.title} · ${version(generation)}`" :platform="lead(generation)!.platform" />
        </AppLink>
        <span
          v-else
          class="row-start-1 grid h-11 place-items-center rounded-lg border border-dashed border-slate-200 text-[10px] text-slate-400 sm:h-14.5"
          :class="column[generation]"
          aria-hidden="true"
        >{{ label(generation) }}</span>

        <div class="row-start-2 flex flex-col items-center gap-0.5 self-start text-center" :class="column[generation]">
          <span class="text-[11px] font-semibold leading-4 text-slate-700">{{ version(generation) }}</span>
          <DropdownMenu v-if="entry.sides[generation].length > 1" :align="generation === 'ps4' ? 'left' : 'right'" panel-class="w-72 px-1.5 py-1.5">
            <button
              type="button"
              aria-haspopup="menu"
              class="inline-flex cursor-pointer items-center gap-0.5 whitespace-nowrap rounded text-[11px] font-medium leading-4 text-sky-700 hover:underline focus-visible:outline-2 focus-visible:outline-sky-600"
            >
              {{ $t('saveTransfer.entry.regions', { count: entry.sides[generation].length - 1 }, entry.sides[generation].length - 1) }}
              <LucideIcon :icon="ChevronDown" class="size-3" />
            </button>
            <template #menu="{ close }">
              <p class="px-2 pb-1 pt-0.5 text-[11px] text-slate-500">
                {{ $t('saveTransfer.entry.lists', { platform: label(generation), count: entry.sides[generation].length }, entry.sides[generation].length) }}
              </p>
              <AppLink
                v-for="(set, index) in entry.sides[generation]"
                :key="set.id"
                :to="`/trophies/${set.id}`"
                role="menuitem"
                class="flex items-center gap-2.5 rounded-lg px-2 py-1.5 transition hover:bg-slate-100"
                :class="{ 'bg-slate-50': index === 0 }"
                @click="close()"
              >
                <span class="relative flex h-6 w-11 shrink-0 items-center justify-center">
                  <TrophySetImage :src="set.icon_url" alt="" :platform="set.platform" />
                </span>
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-xs font-medium text-slate-900">{{ set.name }}</span>
                  <span class="flex items-center gap-1.5 text-[11px] text-slate-500">
                    <span v-if="set.region" class="inline-flex items-center gap-0.5">
                      <LucideIcon :icon="Globe" class="size-3 text-slate-400" /><span class="font-medium tracking-wide">{{ set.region }}</span>
                    </span>
                    <span class="tabular-nums">{{ $t('saveTransfer.entry.listOwners', { count: fmt(set.owners) }, set.owners) }}</span>
                  </span>
                </span>
              </AppLink>
            </template>
          </DropdownMenu>
        </div>
      </template>

      <ul class="col-start-2 row-start-1 flex min-w-0 flex-col gap-2">
        <li v-for="lane in lanes" :key="lane.key" class="flex items-center">
          <span class="sr-only">{{ $t(`saveTransfer.direction.${lane.key}`) }}</span>
          <svg v-if="lane.leftward" viewBox="0 0 10 12" class="h-3 w-2.5 shrink-0" :class="SAVE_TRANSFER_TIER_CLASS[lane.tier].head" aria-hidden="true">
            <path d="M10 0 L0 6 L10 12 Z" fill="currentColor" />
          </svg>
          <span class="min-w-2.5 flex-1 border-t-2" :class="SAVE_TRANSFER_TIER_CLASS[lane.tier].line" aria-hidden="true" />
          <span class="shrink-0 px-1.5"><ToolsSaveTransferTierBadge :tier="lane.tier" /></span>
          <span class="min-w-2.5 flex-1 border-t-2" :class="SAVE_TRANSFER_TIER_CLASS[lane.tier].line" aria-hidden="true" />
          <svg v-if="!lane.leftward" viewBox="0 0 10 12" class="h-3 w-2.5 shrink-0" :class="SAVE_TRANSFER_TIER_CLASS[lane.tier].head" aria-hidden="true">
            <path d="M0 0 L10 6 L0 12 Z" fill="currentColor" />
          </svg>
        </li>
      </ul>
    </div>

    <ul v-if="entry.flags.length" class="flex flex-wrap gap-1">
      <li v-for="flag in entry.flags" :key="flag">
        <Tooltip :content="$t(`saveTransfer.flags.${flag}.hint`)">
          <span class="inline-flex h-5 cursor-default items-center rounded bg-amber-50 px-1.5 text-[11px] font-medium text-amber-800 ring-1 ring-inset ring-amber-200/70">
            {{ $t(`saveTransfer.flags.${flag}.name`) }}
          </span>
        </Tooltip>
      </li>
    </ul>

    <div v-if="note">
      <p ref="noteEl" class="text-xs leading-5 text-slate-500" :class="noteOpen ? '' : 'line-clamp-2'">{{ note }}</p>
      <button
        v-if="noteClamped || noteOpen"
        type="button"
        class="mt-0.5 inline-flex items-center gap-0.5 text-[11px] font-medium text-slate-500 transition hover:text-slate-700"
        :aria-expanded="noteOpen"
        @click="noteOpen = !noteOpen"
      >
        {{ noteOpen ? $t('saveTransfer.entry.less') : $t('saveTransfer.entry.more') }}
        <LucideIcon :icon="ChevronDown" class="size-3 transition" :class="{ 'rotate-180': noteOpen }" />
      </button>
    </div>
  </article>
</template>
