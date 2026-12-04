<script setup lang="ts">
import { Award, CheckCircle2, ChevronRight, Clock3, Gauge, History, Languages, Timer, Trophy, Users, Zap } from 'lucide'
import type { TrophyBrowseItem } from '~/services/trophies'

const props = defineProps<{ game: TrophyBrowseItem; view: 'list' | 'grid'; showReferenceTimes: boolean }>()
const { t } = useI18n()

const languageNames = computed(() => formatList(
  props.game.available_languages.map(language => langLabel(language.language_code)),
))

const showPlatinumComparison = computed(() =>
  props.game.platinum_rate !== null
  && props.game.platinum_achievers !== props.game.completed_players,
)

function rate(value: number | null) {
  return value === null ? '—' : `${value.toFixed(1)}%`
}

// Date part of the set's first sync. Old migrated rows can lack it; rendering
// must not depend on it (a null here once took down every game page listing
// such a set).
const createdDate = computed(() => props.game.created_at?.slice(0, 10) ?? null)
</script>

<template>
  <AppLink
    :to="`/trophies/${game.id}`"
    class="library-entry group"
    :class="{ 'is-card': view === 'grid', 'no-reference-times': !showReferenceTimes }"
    :aria-label="$t('library.preview', { name: game.localized_name })"
  >
    <TrophyLibraryArtwork :game="game" class="entry-art" />

    <div class="entry-name min-w-0">
      <h3
        class="line-clamp-2 text-[13px] font-semibold leading-5 text-slate-800 transition group-hover:text-sky-700"
        :title="game.localized_name === game.name ? undefined : game.name"
        :lang="contentLang(game.display_language, game.localized_name)"
      >
        {{ game.localized_name }}
      </h3>
      <div class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
        <!-- A regional variant: the store region joins the platform badges, reading as "PS5 | NA". -->
        <span v-if="game.region" class="inline-flex overflow-hidden rounded ring-1 ring-slate-300">
          <span
            v-for="platform in game.platform"
            :key="platform"
            class="px-1.5 py-0.5 text-[9px] font-bold leading-3"
            :class="platformBadgeClass(platform)"
          >
            {{ platformLabel(platform) }}
          </span>
          <span class="bg-white px-1.5 py-0.5 text-[9px] font-bold leading-3 tracking-wide text-slate-700" :title="$t('library.region')">
            <span class="sr-only">{{ $t('library.region') }}</span>{{ game.region }}
          </span>
        </span>
        <template v-else>
          <span
            v-for="platform in game.platform"
            :key="platform"
            class="rounded px-1.5 py-0.5 text-[9px] font-bold leading-3"
            :class="platformBadgeClass(platform)"
          >
            {{ platformLabel(platform) }}
          </span>
        </template>
        <span class="text-[10px] text-slate-400">#{{ game.id }}</span>
        <span class="text-[10px] text-slate-400">{{ game.np_communication_id }}</span>
      </div>
      <div class="entry-meta mt-1 flex flex-wrap gap-x-2 text-[9px] leading-4 text-slate-400">
        <time v-if="createdDate" :datetime="game.created_at ?? undefined" class="inline-flex items-center gap-1">
          <LucideIcon :icon="Clock3" class="size-3" />{{ createdDate }}
        </time>
        <span v-if="game.translation_count > 0" class="inline-flex items-center gap-1" :title="languageNames">
          <LucideIcon :icon="Languages" class="size-3" />{{ game.translation_count }}
        </span>
      </div>
    </div>

    <div class="entry-measures">
      <div class="entry-trophies">
        <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span
            v-for="kind in trophyKinds"
            :key="kind.key"
            class="inline-flex items-center gap-1 text-[11px] tabular-nums"
            :title="t(kind.labelKey)"
          >
            <LucideIcon :icon="Trophy" class="size-3" :class="kind.text" stroke-width="1.75" />
            <!-- Text, not aria-label: ARIA ignores aria-label on a plain span. -->
            <span class="sr-only">{{ t(kind.labelKey) }}</span>
            <span class="text-slate-600">{{ game.defined_trophies[kind.key] }}</span>
          </span>
        </div>
        <div class="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-[10px] text-slate-400">
          <span>{{ $t('library.trophyCount', { count: totalDefined(game.defined_trophies) }) }}</span>
          <span aria-hidden="true">·</span>
          <Tooltip :content="$t('library.difficultHint')" placement="top">
            <span class="inline-flex items-center gap-1">
              {{ $t('library.difficultCount', { count: game.difficult_trophy_count }) }}
              <span class="sr-only">— {{ $t('library.difficultHint') }}</span>
            </span>
          </Tooltip>
        </div>

        <!-- Completion rate in green; the platinum rate, when it differs, as the paler bar behind it. -->
        <div class="entry-meter mt-1.5 tabular-nums">
          <div class="relative h-1 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
            <span
              v-if="showPlatinumComparison"
              class="absolute inset-y-0 left-0 rounded-full bg-cyan-200"
              :style="{ width: `${game.platinum_rate}%` }"
            />
            <span class="absolute inset-y-0 left-0 rounded-full bg-emerald-500" :style="{ width: `${game.completion_rate ?? 0}%` }" />
          </div>
          <div class="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 whitespace-nowrap text-[10px] text-slate-400">
            <span class="inline-flex items-center gap-1" :title="t('library.completionRate')">
              <span class="size-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
              <span class="sr-only">{{ t('library.completionRate') }}</span>
              <span aria-hidden="true">{{ $t('library.completedLabel') }}</span>
              <span class="font-semibold text-slate-600">{{ rate(game.completion_rate) }}</span>
            </span>
            <span v-if="showPlatinumComparison" class="inline-flex items-center gap-1" :title="t('library.platinumRate')">
              <span class="size-1.5 rounded-full bg-cyan-300" aria-hidden="true" />
              <span class="sr-only">{{ t('library.platinumRate') }}</span>
              <span aria-hidden="true">{{ $t('library.platinumLabel') }}</span>
              <span class="font-semibold text-slate-600">{{ rate(game.platinum_rate) }}</span>
            </span>
          </div>
        </div>
      </div>

      <div class="entry-players tabular-nums">
        <span class="flex items-center gap-1 text-[10px] text-slate-400">
          <LucideIcon :icon="Users" class="size-2.5 shrink-0 text-sky-500" /><span class="shrink-0">{{ $t('library.playedLabel') }}</span><span class="entry-players-value">{{ fmt(game.owners) }}</span>
        </span>
        <span class="mt-1 flex items-center gap-1 text-[10px] text-slate-400">
          <LucideIcon :icon="History" class="size-2.5 shrink-0 text-amber-500" /><span class="shrink-0">{{ $t('library.recentLabel') }}</span><span class="entry-players-value">{{ fmt(game.recent_players) }}</span>
        </span>
        <span class="mt-1 flex items-center gap-1 text-[10px] text-slate-400">
          <LucideIcon :icon="CheckCircle2" class="size-2.5 shrink-0 text-blue-500" /><span class="shrink-0">{{ $t('library.completedLabel') }}</span><span class="entry-players-value">{{ fmt(game.completed_players) }}</span>
        </span>
        <span v-if="showPlatinumComparison" class="mt-1 flex items-center gap-1 text-[10px] text-slate-400">
          <LucideIcon :icon="Award" class="size-2.5 shrink-0 text-violet-500" /><span class="shrink-0">{{ $t('library.platinumLabel') }}</span><span class="entry-players-value">{{ fmt(game.platinum_achievers) }}</span>
        </span>
      </div>

      <div v-if="showReferenceTimes" class="entry-times tabular-nums">
        <div class="flex items-center gap-1 whitespace-nowrap text-[10px] font-medium text-slate-600">
          <LucideIcon :icon="Clock3" class="size-3 text-slate-400" />
          {{ $t('library.medianShort') }} {{ formatDuration(game.median_completion_time) }}
        </div>
        <div class="time-details mt-1 gap-0.5 text-[9px] leading-4 text-slate-400">
          <span class="flex min-w-0 items-center gap-1"><LucideIcon :icon="Timer" class="size-2.5 shrink-0 text-sky-500" /><span class="shrink-0">{{ $t('library.averageTimeShort') }}</span><span class="ml-auto truncate">{{ formatDuration(game.average_completion_time) }}</span></span>
          <span class="flex min-w-0 items-center gap-1"><LucideIcon :icon="Gauge" class="size-2.5 shrink-0 text-violet-500" /><span class="shrink-0">{{ $t('library.p10Short') }}</span><span class="ml-auto truncate">{{ formatDuration(game.p10_completion_time) }}</span></span>
          <span class="flex min-w-0 items-center gap-1"><LucideIcon :icon="Zap" class="size-2.5 shrink-0 text-amber-500" /><span class="shrink-0">{{ $t('library.fastestShort') }}</span><span class="ml-auto truncate">{{ formatDuration(game.fastest_completion_time) }}</span></span>
        </div>
      </div>
    </div>

    <LucideIcon :icon="ChevronRight" class="entry-arrow size-3.5 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-slate-600" />
  </AppLink>
</template>

<style scoped>
.library-entry {
  display: grid;
  grid-template-columns: 80px minmax(0, 1fr);
  gap: 9px 12px;
  padding: 13px 14px;
  align-items: start;
  transition: background-color 150ms;
}
.library-entry:hover { background: var(--color-slate-50); }
.library-entry:not(.is-card):nth-child(even) { background: var(--color-slate-50); }
.library-entry:not(.is-card):hover { background: var(--color-slate-100); }
.library-entry:focus-visible { outline: 2px solid var(--color-sky-600); outline-offset: -2px; }
.entry-art { width: 80px; height: 64px; grid-column: 1; }
.entry-name { grid-column: 2; }
.entry-measures { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 16px; }
.entry-trophies, .entry-times { grid-column: 1 / -1; }
.entry-arrow { display: none; }
.time-details { display: flex; flex-direction: column; }
.entry-players-value { margin-left: auto; }

@media (min-width: 768px) {
  .library-entry:not(.is-card) {
    grid-template-columns: 96px minmax(160px, 1fr) 196px 100px 166px 12px;
    column-gap: 12px;
    padding: 11px 16px;
    min-height: 102px;
    align-items: center;
  }
  .library-entry:not(.is-card).no-reference-times {
    grid-template-columns: 96px minmax(160px, 1fr) 196px 100px 12px;
  }
  .library-entry:not(.is-card) .entry-art { width: 96px; height: 64px; grid-column: auto; }
  .library-entry:not(.is-card) .entry-name { grid-column: auto; }
  .library-entry:not(.is-card) .entry-measures { display: contents; }
  .library-entry:not(.is-card) .entry-trophies,
  .library-entry:not(.is-card) .entry-times { grid-column: auto; }
  .library-entry:not(.is-card) .entry-arrow { display: block; }
}

.is-card {
  background: white;
  border: 1px solid var(--color-slate-200);
  border-radius: 8px;
  grid-template-columns: 76px minmax(0, 1fr);
  gap: 10px 12px;
  padding: 13px;
  overflow: hidden;
  box-shadow: 0 1px 2px rgb(15 23 42 / 0.025);
}
.is-card:hover {
  background: white;
  border-color: var(--color-slate-300);
  box-shadow: 0 5px 16px rgb(15 23 42 / 0.06);
}
.is-card .entry-art { width: 76px; height: 64px; }
.is-card .entry-measures {
  display: flex;
  flex-direction: column;
  gap: 0;
  border-top: 1px solid var(--color-slate-100);
  padding-top: 9px;
}
.is-card .entry-trophies,
.is-card .entry-times { grid-column: auto; }
.is-card .entry-trophies {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 4px 12px;
}
.is-card .entry-trophies > div:nth-child(2) { margin-top: 0; }
.is-card .entry-meter { flex-basis: 100%; margin-top: 2px; }
.is-card .entry-players {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px 12px;
}
.is-card .entry-players { padding-top: 8px; }
.is-card .entry-players > span { margin-top: 0; }
.is-card .entry-times {
  margin-top: 9px;
  border-top: 1px dashed var(--color-slate-200);
  padding-top: 8px;
}

@media (max-width: 767px) {
  .library-entry:not(.is-card) {
    grid-template-columns: 72px minmax(0, 1fr);
    gap: 8px 11px;
    padding: 12px;
  }
  .library-entry:not(.is-card) .entry-art { width: 72px; height: 56px; }
  .library-entry:not(.is-card) .entry-measures {
    display: flex;
    flex-direction: column;
    gap: 0;
  }
  .library-entry:not(.is-card) .entry-trophies {
    grid-column: auto;
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 4px 12px;
    margin-top: 1px;
    border-top: 1px solid var(--color-slate-100);
    padding-top: 8px;
  }
  .library-entry:not(.is-card) .entry-trophies > div:nth-child(2) { margin-top: 0; }
  .library-entry:not(.is-card) .entry-meter { flex-basis: 100%; margin-top: 2px; }
  .library-entry:not(.is-card) .entry-players {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 5px 12px;
  }
  .library-entry:not(.is-card) .entry-players { padding-top: 7px; }
  .library-entry:not(.is-card) .entry-players > span { margin-top: 0; }
  .library-entry:not(.is-card) .entry-times {
    grid-column: auto;
    margin-top: 8px;
    border-top: 1px dashed var(--color-slate-200);
    padding-top: 7px;
  }
}

@media (min-width: 1024px) {
  .is-card .entry-measures {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(166px, 0.9fr);
    grid-template-areas:
      'trophies trophies'
      'players times';
    column-gap: 18px;
  }
  .is-card .entry-trophies { grid-area: trophies; }
  .is-card .entry-players { grid-area: players; align-self: start; }
  .is-card .entry-times {
    grid-area: times;
    align-self: stretch;
    margin-top: 7px;
    border-top: 0;
    border-left: 1px dashed var(--color-slate-200);
    padding-top: 0;
    padding-left: 16px;
  }
  .is-card.no-reference-times .entry-measures {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas:
      'trophies'
      'players';
  }
}

@media (prefers-reduced-motion: reduce) {
  .library-entry, .entry-arrow { transition: none; transform: none; }
}
</style>
