<script setup lang="ts">
import { ArrowRightLeft, ChevronRight, Search, X } from 'lucide'
import { useSaveTransfers, type SaveTransferTier } from '~/services/saveTransfers'
import type { SaveTransferQuery, SaveTransferRow, SaveTransferSort } from '~/utils/saveTransfer'

/**
 * "Carry your save over": games whose PS4 and PS5 lists are separate, where a
 * save from one version makes the other's trophies pop. The whole list comes
 * server-rendered (a few hundred games); searching, filtering and paging
 * ({@link SAVE_TRANSFER_PAGE_SIZE} cards a page) happen in the browser and are
 * mirrored in the URL (`?q=&dir=&tier=&sort=&page=`), so a view can be shared.
 * It opens on the instant tier (`?tier=all` for every tier).
 * Play Check links here as `#st-{id}` for the games it doesn't score because of
 * this; the page turns to that game, switching to its tier if the filters hide it.
 */
const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const saveTransfers = useSaveTransfers()

const state = computed(() => parseSaveTransferQuery(route.query))

// Kept slim (`toSaveTransferRow`): the whole list travels in the page payload.
// Names are localized, so a language change fetches again.
const { acceptLanguage } = usePreferences()
const { data: list, status, refresh } = await useAsyncData('save-transfers', async () => {
  const { data } = await saveTransfers.list()
  return { rows: data.map(toSaveTransferRow) }
}, { watch: [acceptLanguage] })
const entries = computed<SaveTransferRow[]>(() => list.value?.rows ?? [])
const haystacks = computed(() => new Map(entries.value.map(entry => [entry.id, saveTransferHaystack(entry)])))

/** Where a state leads: its query, then the interface language. */
function locationFor(next: SaveTransferQuery, hash?: string) {
  return localizeTo({ query: saveTransferQueryString(next), hash })
}

/** Filter changes replace the history entry and go back to page 1. */
function update(patch: Partial<Omit<SaveTransferQuery, 'page'>>) {
  void router.replace(locationFor({ ...state.value, ...patch, page: 1 }))
}

// The search box writes to the URL after a short pause, not on every key.
const search = ref(state.value.q)
watch(() => state.value.q, (q) => { if (q !== search.value.trim()) search.value = q })
let searchTimer: ReturnType<typeof setTimeout> | undefined
watch(search, (value) => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    // Back/Forward also refill the box: that isn't a new search, so keep the page.
    const q = value.trim().slice(0, 100)
    if (q !== state.value.q) update({ q })
  }, 250)
})
onBeforeUnmount(() => clearTimeout(searchTimer))

const filtersActive = computed(() => Boolean(state.value.q || state.value.dir || state.value.tier !== SAVE_TRANSFER_DEFAULT_TIER))
function clearFilters() {
  search.value = ''
  update({ q: '', dir: null, tier: SAVE_TRANSFER_DEFAULT_TIER })
}

/** Games per tier, in either direction: the legend's counts. */
const tierCounts = computed(() => {
  const counts: Record<SaveTransferTier, number> = { instant: 0, partial: 0, retrigger: 0 }
  for (const entry of entries.value) {
    for (const tier of SAVE_TRANSFER_TIERS) {
      if (entry.to_ps5 === tier || entry.to_ps4 === tier) counts[tier]++
    }
  }
  return counts
})

const directionOptions = computed(() => [
  { value: null, label: t('saveTransfer.filters.allDirections') },
  { value: 'to_ps5' as const, label: t('saveTransfer.direction.to_ps5') },
  { value: 'to_ps4' as const, label: t('saveTransfer.direction.to_ps4') },
  { value: 'both' as const, label: t('saveTransfer.direction.both') },
])
const sortOptions = computed(() => (['popular', 'name', 'latest'] as const).map(value => ({ value, label: t(`saveTransfer.filters.sort.${value}`) })))

// ── The list ────────────────────────────────────────────────────────────────
const collator = computed(() => new Intl.Collator(undefined, { sensitivity: 'base', numeric: true }))

/** The games a view lists, in its order (every page). */
function listFor(view: SaveTransferQuery): SaveTransferRow[] {
  const list = entries.value.filter(entry => saveTransferMatches(entry, view, haystacks.value.get(entry.id) ?? ''))
  if (view.sort === 'name') list.sort((a, b) => collator.value.compare(a.title, b.title))
  else if (view.sort === 'latest') list.sort((a, b) => (b.published_at ?? '').localeCompare(a.published_at ?? '') || b.id - a.id)
  return list
}
const shown = computed(() => listFor(state.value))

// ── Pages ───────────────────────────────────────────────────────────────────
const totalPages = computed(() => Math.max(1, Math.ceil(shown.value.length / SAVE_TRANSFER_PAGE_SIZE)))
/** The URL's page; past the end (the list got shorter) it's the last page. */
const page = computed(() => Math.min(state.value.page, totalPages.value))
const pageEntries = computed(() => shown.value.slice((page.value - 1) * SAVE_TRANSFER_PAGE_SIZE, page.value * SAVE_TRANSFER_PAGE_SIZE))
const range = computed(() => t('saveTransfer.filters.range', {
  start: fmt((page.value - 1) * SAVE_TRANSFER_PAGE_SIZE + 1),
  end: fmt((page.value - 1) * SAVE_TRANSFER_PAGE_SIZE + pageEntries.value.length),
  total: fmt(shown.value.length),
}))
const paged = computed(() => status.value !== 'error' && totalPages.value > 1)

// Real URLs for the pager: crawlable, and openable in a new tab.
const pageHref = (value: number) => router.resolve(locationFor({ ...state.value, page: value })).href

/** Page changes push, so Back returns to the previous page; from the bottom pager, scroll back up to the list. */
function changePage(value: number) {
  void router.push(locationFor({ ...state.value, page: value })).then(() => {
    // After the router's own scroll handling (leaving a `#st-…` link scrolls to the top).
    requestAnimationFrame(() => {
      const results = document.getElementById('save-transfer-results')
      if (results && results.getBoundingClientRect().top < 0) results.scrollIntoView({ block: 'start' })
    })
  })
}

useSeo({
  title: () => (page.value > 1 ? t('seo.paged', { title: t('seo.saveTransfer.title'), page: page.value }) : t('seo.saveTransfer.title')),
  description: () => t('seo.saveTransfer.description'),
  // The bare list and its pages are indexed; filtered views are not.
  canonicalQuery: () => (page.value > 1 ? { page: String(page.value) } : undefined),
  noindex: () => Object.keys(saveTransferQueryString({ ...state.value, page: 1 })).length > 0,
})

/** Nothing in this tier: how many games the same search finds across every tier. */
const elsewhere = computed(() => {
  if (shown.value.length || !state.value.tier) return 0
  const all = { ...state.value, tier: null }
  return entries.value.filter(entry => saveTransferMatches(entry, all, haystacks.value.get(entry.id) ?? '')).length
})

// An anchor from Play Check (`#st-12`): ring that card for a moment. The
// default tier hides partial games, so switch to the game's tier first, then
// turn to the page it's on.
const highlighted = ref<number | null>(null)
onMounted(async () => {
  const match = /^#st-(\d+)$/.exec(route.hash)
  if (!match) return
  const id = Number(match[1])
  const entry = entries.value.find(item => item.id === id)
  if (entry) {
    const visible = shown.value.some(item => item.id === id)
    const view = visible ? state.value : { ...state.value, q: '', dir: null, tier: saveTransferBestTier(entry) }
    const target = saveTransferPageOf((visible ? shown.value : listFor(view)).findIndex(item => item.id === id))
    if (!visible || target !== page.value) await router.replace(locationFor({ ...view, page: target }, route.hash))
  }
  highlighted.value = id
  await nextTick()
  document.getElementById(saveTransferAnchor(id))?.scrollIntoView({ block: 'center' })
  setTimeout(() => { if (highlighted.value === id) highlighted.value = null }, 4000)
})
</script>

<template>
  <div class="space-y-4">
    <nav :aria-label="$t('common.breadcrumb')" class="flex min-w-0 items-center gap-1.5 text-xs text-slate-400">
      <AppLink to="/tools" class="shrink-0 transition hover:text-slate-900">{{ $t('tools.title') }}</AppLink>
      <LucideIcon :icon="ChevronRight" class="size-3 shrink-0" />
      <span class="truncate text-slate-600" aria-current="page">{{ $t('saveTransfer.title') }}</span>
    </nav>

    <section class="rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <div class="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 sm:gap-x-3.5">
        <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-slate-900 text-white sm:row-span-2 sm:size-10 sm:self-start">
          <LucideIcon :icon="ArrowRightLeft" class="size-5" />
        </span>
        <h1 class="text-base font-semibold text-slate-900">{{ $t('saveTransfer.title') }}</h1>
        <p class="col-span-2 mt-2 text-sm leading-6 text-slate-500 sm:col-span-1 sm:col-start-2 sm:mt-1">{{ $t('saveTransfer.intro') }}</p>
      </div>
    </section>

    <ToolsSaveTransferLegend :counts="tierCounts" :selected="state.tier" @select="tier => update({ tier })" />

    <section id="save-transfer-results" class="scroll-mt-20 rounded-lg border border-slate-200 bg-white shadow-sm">
      <!-- Filters -->
      <div class="flex flex-col gap-2.5 border-b border-slate-100 p-3 sm:flex-row sm:items-center">
        <label class="relative min-w-0 flex-1">
          <span class="sr-only">{{ $t('saveTransfer.filters.search') }}</span>
          <LucideIcon :icon="Search" class="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
          <input
            v-model="search"
            type="search"
            :placeholder="$t('saveTransfer.filters.search')"
            maxlength="100"
            class="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-2.5 text-xs text-slate-900 transition placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
          >
        </label>
        <div class="flex flex-wrap items-center gap-1" role="group" :aria-label="$t('saveTransfer.filters.direction')">
          <button
            v-for="option in directionOptions"
            :key="option.value ?? 'all'"
            type="button"
            class="h-7 rounded-full px-2.5 text-xs font-medium transition"
            :class="state.dir === option.value ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'"
            :aria-pressed="state.dir === option.value"
            @click="update({ dir: option.value })"
          >
            {{ option.label }}
          </button>
        </div>
        <label class="flex shrink-0 items-center gap-1.5 text-xs text-slate-500">
          <span>{{ $t('saveTransfer.filters.sortLabel') }}</span>
          <select
            :value="state.sort"
            class="h-7 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 focus:border-slate-400 focus:outline-none"
            @change="update({ sort: ($event.target as HTMLSelectElement).value as SaveTransferSort })"
          >
            <option v-for="option in sortOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
          </select>
        </label>
      </div>

      <div class="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 pt-3 text-xs text-slate-500" :class="paged ? 'justify-between' : ''">
        <div class="flex min-w-0 grow items-center justify-between gap-3" :class="paged ? 'sm:grow-0 sm:justify-start' : ''">
          <span aria-live="polite">{{ paged ? range : $t('saveTransfer.filters.count', { count: fmt(shown.length), total: fmt(entries.length) }, shown.length) }}</span>
          <button v-if="filtersActive" type="button" class="inline-flex shrink-0 items-center gap-1 font-medium text-slate-500 transition hover:text-slate-900" @click="clearFilters">
            <LucideIcon :icon="X" class="size-3" />{{ $t('saveTransfer.filters.clear') }}
          </button>
        </div>
        <Pagination v-if="paged" :page="page" :total-pages="totalPages" :siblings="2" :href-for="pageHref" @update:page="changePage" />
      </div>

      <div v-if="status === 'error'" class="flex flex-col items-center gap-3 px-6 py-10 text-center text-sm text-slate-500">
        <p>{{ $t('saveTransfer.failed') }}</p>
        <button type="button" class="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50" @click="refresh()">
          {{ $t('common.retry') }}
        </button>
      </div>
      <div v-else-if="shown.length === 0" class="flex flex-col items-center gap-3 px-6 py-10 text-center text-sm text-slate-500">
        <p>{{ entries.length ? $t('saveTransfer.filters.empty') : $t('saveTransfer.empty') }}</p>
        <button
          v-if="elsewhere"
          type="button"
          class="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
          @click="update({ tier: null })"
        >
          {{ $t('saveTransfer.filters.elsewhere', { count: fmt(elsewhere) }, elsewhere) }}
        </button>
      </div>
      <div v-else class="grid gap-2.5 p-3 lg:grid-cols-2">
        <ToolsSaveTransferEntryCard
          v-for="entry in pageEntries"
          :key="entry.id"
          :entry="entry"
          :highlight="highlighted === entry.id"
        />
      </div>

      <div v-if="paged" class="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-3 py-3">
        <p class="text-xs text-slate-500">{{ range }}</p>
        <Pagination :page="page" :total-pages="totalPages" :siblings="2" :href-for="pageHref" @update:page="changePage" />
      </div>
    </section>
  </div>
</template>
