<script setup lang="ts">
import { PencilLine, UserRound, X } from 'lucide'
import type { SeriesDetail } from '~/services/series'
import { mainStages, seriesCoverWall, seriesPlatforms, seriesYears, stageStateMap } from '~/utils/series'

/**
 * Top of the series page, on a dark band: the box art of the series' games as
 * a tilted wall behind it (a strip across the top on phones), the name as text
 * so it can be selected and copied, the series' size in a few big numbers, and
 * the trophies one version of each stage adds up to.
 *
 * The footer shows whose progress the page carries: `?psnid=` when given,
 * otherwise the signed-in reader's own (the page fetches it without touching
 * the URL). A PSN ID box to look up someone else is always there; a guest with
 * no `?psnid=` gets just the box.
 */
const props = defineProps<{
  series: SeriesDetail
  /** `?psnid=` as given in the URL; empty when the page falls back to the reader. */
  psnid: string
}>()
const emit = defineEmits<{ view: [psnid: string] }>()

const { t } = useI18n()
const { user, hasRole } = useAuth()

const viewer = computed(() => props.series.viewer)
const hasProgress = computed(() => Boolean(viewer.value?.found && viewer.value.is_public && viewer.value.status))
const states = computed(() => stageStateMap(viewer.value))
const track = computed(() => mainStages(props.series.stages).map(stage => ({
  name: stage.name,
  state: states.value.get(stage.id)?.state ?? 'none',
  best: states.value.get(stage.id)?.best ?? 0,
})))
const years = computed(() => seriesYears(props.series))
const platforms = computed(() => seriesPlatforms(props.series.stages).map(platformLabel))
const showOriginal = computed(() => props.series.name !== props.series.localized_name)
const ownPsnid = computed(() => user.value?.psnid ?? '')
const tiers = computed(() => trophyKinds.map(kind => ({ dot: kind.dot, label: t(kind.labelKey), count: props.series.tier_totals[kind.key] })))
const stats = computed(() => [
  { label: t('series.detail.facts.stages'), value: fmt(props.series.stage_count) },
  ...(props.series.side_count ? [{ label: t('series.detail.facts.side'), value: fmt(props.series.side_count) }] : []),
  { label: t('series.detail.facts.trophySets'), value: fmt(props.series.trophy_set_count) },
  { label: t('series.detail.facts.players'), value: fmt(props.series.popularity) },
])

// Enough tiles to fill the wall: 4 columns on wider screens, 6 on phones.
// Art that fails to load is dropped and the rest close up.
const WALL_TILES = 18
const broken = ref(new Set<string>())
const wall = computed(() => seriesCoverWall(props.series.stages, WALL_TILES, broken.value))
function dropTile(url: string) {
  broken.value = new Set(broken.value).add(url)
}
// Columns start at different heights, like a stack of boxes.
function tileOffset(index: number): string {
  const phone = index % 2 === 1 ? 'max-sm:mt-6' : ''
  const wide = index % 4 === 1 ? 'sm:mt-10' : index % 4 === 3 ? 'sm:-mt-8' : ''
  return `${phone} ${wide}`
}

// Someone picked through `?psnid=`: offer the way back — to the reader's own
// progress when signed in, to the plain page for a guest.
const picked = computed(() => Boolean(props.psnid) && props.psnid.toLowerCase() !== ownPsnid.value.toLowerCase())
</script>

<template>
  <section class="relative overflow-hidden rounded-xl bg-[#0c0f1a] text-white shadow-sm">
    <template v-if="wall.length">
      <div
        aria-hidden="true"
        class="pointer-events-none absolute -top-[70px] left-[-25%] grid w-[150%] -rotate-[8deg] grid-cols-6 gap-2 sm:-right-[60px] sm:-top-[90px] sm:left-auto sm:w-[62%] sm:-rotate-[10deg] sm:grid-cols-4 sm:gap-3"
      >
        <img
          v-for="(cover, index) in wall"
          :key="index"
          :src="cover.url"
          :srcset="cover.srcset ?? undefined"
          sizes="(min-width: 640px) 160px, 70px"
          alt=""
          decoding="async"
          class="aspect-[3/4] w-full rounded-lg object-cover"
          :class="tileOffset(index)"
          :style="cover.color ? { backgroundColor: cover.color } : undefined"
          @error="dropTile(cover.url)"
        />
      </div>
      <!-- Fades the wall into the ground under the text: from the top on phones, from the left on wider screens. -->
      <div class="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgb(12_15_26/0.2)_0,rgb(12_15_26/0.75)_110px,#0c0f1a_175px)] sm:bg-[linear-gradient(90deg,#0c0f1a_38%,rgb(12_15_26/0.82)_55%,rgb(12_15_26/0.25)_100%)]" />
    </template>

    <AppLink
      v-if="hasRole('admin')"
      :to="`/admin/series/${series.id}`"
      class="absolute right-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-md bg-[#0c0f1a]/70 px-2.5 py-1.5 text-xs font-medium text-slate-200 ring-1 ring-inset ring-white/15 backdrop-blur transition hover:text-white"
    >
      <LucideIcon :icon="PencilLine" class="size-3.5" />{{ $t('series.detail.edit') }}
    </AppLink>

    <div class="relative max-w-[520px] px-5 pb-5 sm:px-8 sm:pb-6 sm:pt-8" :class="wall.length ? 'pt-[150px]' : 'pt-6'">
      <p class="text-[11px] font-bold tracking-[0.12em] text-cyan-400">{{ $t('series.detail.eyebrow') }}</p>
      <h1 class="mt-2 text-[26px] font-bold leading-tight text-balance sm:text-[32px]" :lang="contentLang(series.display_language, series.localized_name)">{{ series.localized_name }}</h1>
      <p v-if="showOriginal" class="mt-1 text-sm text-slate-400">{{ series.name }}</p>

      <div v-if="years || platforms.length" class="mt-4 flex flex-wrap gap-1.5 text-xs text-slate-200">
        <span v-if="years" class="inline-flex h-6 items-center rounded-md bg-white/[0.08] px-2.5 tabular-nums ring-1 ring-inset ring-white/15" :title="$t('series.detail.facts.years')">{{ years }}</span>
        <span v-if="platforms.length" class="inline-flex h-6 items-center divide-x divide-white/20 rounded-md bg-white/[0.08] font-semibold ring-1 ring-inset ring-white/15">
          <span v-for="platform in platforms" :key="platform" class="px-2">{{ platform }}</span>
        </span>
      </div>

      <dl class="mt-5 flex flex-wrap gap-x-7 gap-y-3 sm:mt-6">
        <div v-for="stat in stats" :key="stat.label" class="flex flex-col-reverse">
          <dt class="mt-1.5 text-xs text-slate-400">{{ stat.label }}</dt>
          <dd class="text-xl font-bold leading-none tabular-nums sm:text-2xl">{{ stat.value }}</dd>
        </div>
      </dl>

      <p class="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
        <span>{{ $t('series.detail.tierTotals') }}</span>
        <span v-for="tier in tiers" :key="tier.label" class="inline-flex items-center gap-1 text-slate-300 tabular-nums" :title="tier.label">
          <span class="size-2 rounded-full" :class="tier.dot" />{{ tier.count }}
        </span>
      </p>
    </div>

    <div class="relative flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-white/10 bg-[#0c0f1a]/70 px-5 py-3.5 backdrop-blur-sm sm:px-8">
      <!-- A player's progress -->
      <template v-if="hasProgress && viewer">
        <AppLink :to="`/p/${viewer.psnid}`" class="inline-flex items-center gap-2.5 text-sm font-semibold text-white transition hover:text-cyan-300">
          <img v-if="viewer.avatar_url" :src="viewer.avatar_url" alt="" class="size-7 rounded-full bg-white/10 object-cover" />
          <span v-else class="grid size-7 place-items-center rounded-full bg-white/10 text-slate-300"><LucideIcon :icon="UserRound" class="size-4" /></span>
          {{ viewer.psnid }}
        </AppLink>
        <span class="text-[13px] text-slate-300 tabular-nums">{{ $t('series.viewer.done', { done: viewer.done, total: viewer.total }) }}</span>
        <SeriesStatusBadge :status="viewer.status!" dark />
        <SeriesStageTrack
          class="w-full lg:w-auto lg:min-w-32 lg:flex-1"
          dark
          :stages="track"
          :label="$t('series.viewer.done', { done: viewer.done, total: viewer.total })"
        />
      </template>

      <!-- Unknown or private player -->
      <span v-else-if="viewer" class="text-[13px] text-slate-300">
        {{ viewer.found ? $t('series.viewer.private', { psnid: viewer.psnid }) : $t('series.viewer.notFound', { psnid: viewer.psnid }) }}
      </span>

      <span v-else class="text-[13px] text-slate-400">{{ $t('series.viewer.label') }}</span>

      <div class="flex w-full flex-wrap items-center gap-2 sm:ml-auto sm:w-auto">
        <SeriesPlayerLookup dark @view="emit('view', $event)" />
        <button
          v-if="picked && ownPsnid"
          type="button"
          class="inline-flex h-8 items-center gap-1.5 rounded-md bg-white/[0.08] px-2.5 text-xs font-medium text-slate-200 ring-1 ring-inset ring-white/15 transition hover:text-white"
          @click="emit('view', '')"
        >
          <LucideIcon :icon="UserRound" class="size-3.5" />{{ $t('series.viewer.mine') }}
        </button>
        <button
          v-else-if="picked"
          type="button"
          class="inline-flex h-8 items-center gap-1 px-1 text-xs text-slate-400 transition hover:text-white"
          @click="emit('view', '')"
        >
          <LucideIcon :icon="X" class="size-3.5" />{{ $t('series.viewer.clear') }}
        </button>
      </div>
    </div>
  </section>
</template>
