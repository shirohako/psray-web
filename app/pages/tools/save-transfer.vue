<script setup lang="ts">
import { ArrowRightLeft, ChevronDown, ChevronRight, Search, X } from 'lucide'
import { useSaveTransfers, type SaveTransferEntry, type SaveTransferListMeta, type SaveTransferTier } from '~/services/saveTransfers'
import type { SaveTransferQuery, SaveTransferSort } from '~/utils/saveTransfer'

/**
 * "Carry your save over": games whose PS4 and PS5 lists are separate, where a
 * save from one version makes the other's trophies pop. The API searches,
 * filters, sorts and pages the list ({@link SAVE_TRANSFER_PAGE_SIZE} games a
 * page); the view lives in the URL (`?q=&dir=&tier=&sort=&page=`), so it can
 * be shared and Back/Forward restore it. It opens on the instant tier
 * (`?tier=all` for every tier).
 * Play Check links here as `#st-{id}` for the games it doesn't score because of
 * this; the page asks the API where that game is and turns there.
 */
const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const saveTransfers = useSaveTransfers()

const state = computed(() => parseSaveTransferQuery(route.query))
const page = computed(() => state.value.page)

// `lazy` lets client-side navigation show the page at once; the server still
// waits. A new view keeps the last page on screen (dimmed) until it arrives.
const { data: response, status, error, refresh } = await useApiFetchRaw<SaveTransferEntry[], SaveTransferListMeta>(
  () => saveTransferListPath(state.value),
  { lazy: true },
)
const entries = computed(() => response.value?.data ?? [])
const meta = computed(() => response.value?.meta)
const totalPages = computed(() => meta.value?.total_pages ?? 1)
const pending = useFetchPending(status)

// 503 while the API is down, 404 past the last page: only real lists get indexed.
const { failed } = useListResponse({ error, meta, page })

useSeo({
  title: () => (page.value > 1 ? t('seo.paged', { title: t('seo.saveTransfer.title'), page: page.value }) : t('seo.saveTransfer.title')),
  description: () => t('seo.saveTransfer.description'),
  // The bare list and its pages are indexed; filtered views are not.
  canonicalQuery: () => (page.value > 1 ? { page: String(page.value) } : undefined),
  noindex: () => Object.keys(saveTransferQueryString({ ...state.value, page: 1 })).length > 0 || failed.value,
})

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

/** Phones show the intro folded to two lines until this is opened. */
const introOpen = ref(false)

const filtersActive = computed(() => Boolean(state.value.q || state.value.dir || state.value.tier !== SAVE_TRANSFER_DEFAULT_TIER))
function clearFilters() {
  search.value = ''
  update({ q: '', dir: null, tier: SAVE_TRANSFER_DEFAULT_TIER })
}

/** Games per tier, in either direction, whatever the filters: the legend's counts. */
const tierCounts = computed<Record<SaveTransferTier, number>>(() => meta.value?.tiers ?? { instant: 0, partial: 0, retrigger: 0 })

const directionOptions = computed(() => [
  { value: null, label: t('saveTransfer.filters.allDirections') },
  { value: 'to_ps5' as const, label: t('saveTransfer.direction.to_ps5') },
  { value: 'to_ps4' as const, label: t('saveTransfer.direction.to_ps4') },
  { value: 'both' as const, label: t('saveTransfer.direction.both') },
])
const sortOptions = computed(() => (['popular', 'name', 'latest'] as const).map(value => ({ value, label: t(`saveTransfer.filters.sort.${value}`) })))

// ── Pages ───────────────────────────────────────────────────────────────────
const total = computed(() => meta.value?.total ?? 0)
/** "21–40 of 125 games" on a page with games; just the count otherwise (one page, or past the end). */
const range = computed(() => {
  if (!entries.value.length || totalPages.value <= 1) return t('saveTransfer.filters.count', { count: fmt(total.value) }, total.value)
  const start = (page.value - 1) * SAVE_TRANSFER_PAGE_SIZE + 1
  return t('saveTransfer.filters.range', { start: fmt(start), end: fmt(start + entries.value.length - 1), total: fmt(total.value) })
})
const paged = computed(() => !error.value && totalPages.value > 1)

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

/** Nothing in this tier: how many games the same search finds across every tier. */
const elsewhere = computed(() => (meta.value && total.value === 0 && state.value.tier ? meta.value.any_tier : 0))

// An anchor from Play Check (`#st-12`): ring that card for a moment. When it
// isn't on this page, the API says which view and page it is on (its own tier
// when the filters hide it); turn there and wait for that page.
const highlighted = ref<number | null>(null)
const listed = (id: number) => entries.value.some(entry => entry.id === id)

/** Resolves `true` once the list on screen holds the game, `false` after 10 s. */
function arrival(id: number): Promise<boolean> {
  return new Promise((resolve) => {
    let stop = () => {}
    const timer = setTimeout(() => { stop(); resolve(false) }, 10_000)
    stop = watch(entries, () => {
      if (!listed(id)) return
      clearTimeout(timer)
      stop()
      resolve(true)
    })
  })
}

onMounted(async () => {
  const match = /^#st-(\d+)$/.exec(route.hash)
  if (!match) return
  const id = Number(match[1])
  if (!listed(id)) {
    const view = await saveTransfers.locate(id, saveTransferApiQuery(state.value)).catch(() => null)
    if (!view) return
    const arrived = arrival(id)
    await router.replace(locationFor({ q: view.q ?? '', dir: view.dir, tier: view.tier, sort: view.sort, page: view.page }, route.hash))
    if (!await arrived) return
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
        <!-- Phones fold the intro to two lines so the list starts sooner. -->
        <p class="col-span-2 mt-2 text-sm leading-6 text-slate-500 sm:col-span-1 sm:col-start-2 sm:mt-1" :class="introOpen ? '' : 'max-sm:line-clamp-2'">{{ $t('saveTransfer.intro') }}</p>
        <button
          type="button"
          class="col-span-2 mt-0.5 inline-flex items-center gap-0.5 justify-self-start text-xs font-medium text-slate-500 transition hover:text-slate-700 sm:hidden"
          :aria-expanded="introOpen"
          @click="introOpen = !introOpen"
        >
          {{ introOpen ? $t('saveTransfer.entry.less') : $t('saveTransfer.entry.more') }}
          <LucideIcon :icon="ChevronDown" class="size-3 transition" :class="{ 'rotate-180': introOpen }" />
        </button>
      </div>
    </section>

    <ToolsSaveTransferLegend :counts="tierCounts" :selected="state.tier" @select="tier => update({ tier })" />

    <!--
      From sm the filters, pager and cards share one panel. On phones the panel
      goes away (no cards inside a card): the filters get their own card, and the
      pager and game cards sit on the page.
    -->
    <section id="save-transfer-results" class="scroll-mt-20 sm:rounded-lg sm:border sm:border-slate-200 sm:bg-white sm:shadow-sm">
      <!-- Filters. Phones: search and sort on one row, the directions as a segmented control under them. -->
      <div class="flex flex-wrap items-center gap-2 p-3 max-sm:rounded-lg max-sm:border max-sm:border-slate-200 max-sm:bg-white max-sm:shadow-sm sm:flex-nowrap sm:gap-2.5 sm:border-b sm:border-slate-100">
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
        <div
          class="flex items-center gap-1 max-sm:order-last max-sm:w-full max-sm:gap-0.5 max-sm:rounded-lg max-sm:bg-slate-100 max-sm:p-0.5 sm:flex-wrap"
          role="group"
          :aria-label="$t('saveTransfer.filters.direction')"
        >
          <button
            v-for="option in directionOptions"
            :key="option.value ?? 'all'"
            type="button"
            class="h-7 whitespace-nowrap rounded-full px-2.5 text-xs font-medium transition max-sm:flex-1 max-sm:rounded-md max-sm:px-1"
            :class="state.dir === option.value
              ? 'max-sm:bg-white max-sm:text-slate-900 max-sm:shadow-sm sm:bg-slate-900 sm:text-white'
              : 'text-slate-600 sm:hover:bg-slate-100'"
            :aria-pressed="state.dir === option.value"
            @click="update({ dir: option.value })"
          >
            {{ option.label }}
          </button>
        </div>
        <label class="flex shrink-0 items-center gap-1.5 text-xs text-slate-500">
          <span class="max-sm:sr-only">{{ $t('saveTransfer.filters.sortLabel') }}</span>
          <select
            :value="state.sort"
            class="h-8.5 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 focus:border-slate-400 focus:outline-none sm:h-7"
            @change="update({ sort: ($event.target as HTMLSelectElement).value as SaveTransferSort })"
          >
            <option v-for="option in sortOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
          </select>
        </label>
      </div>

      <div class="flex flex-wrap items-center gap-x-3 gap-y-2 px-0.5 pt-3 text-xs text-slate-500 sm:px-3" :class="paged ? 'justify-between' : ''">
        <div class="flex min-w-0 grow items-center justify-between gap-3" :class="paged ? 'sm:grow-0 sm:justify-start' : ''">
          <span v-if="meta" aria-live="polite">{{ range }}</span>
          <span v-else class="skeleton skeleton-soft h-3 w-24 rounded" aria-hidden="true" />
          <button v-if="filtersActive" type="button" class="inline-flex shrink-0 items-center gap-1 font-medium text-slate-500 transition hover:text-slate-900" @click="clearFilters">
            <LucideIcon :icon="X" class="size-3" />{{ $t('saveTransfer.filters.clear') }}
          </button>
        </div>
        <Pagination v-if="paged" :page="page" :total-pages="totalPages" :siblings="2" :href-for="pageHref" @update:page="changePage" />
      </div>

      <div v-if="error && !pending" class="flex flex-col items-center gap-3 px-6 py-10 text-center text-sm text-slate-500 max-sm:mt-3 max-sm:rounded-lg max-sm:border max-sm:border-slate-200 max-sm:bg-white">
        <p>{{ $t('saveTransfer.failed') }}</p>
        <button type="button" class="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50" @click="refresh()">
          {{ $t('common.retry') }}
        </button>
      </div>
      <!-- First load on a client-side visit: placeholders on the same grid -->
      <div v-else-if="!meta" class="grid grid-cols-1 gap-2.5 pt-3 sm:p-3 lg:grid-cols-2" aria-hidden="true">
        <div v-for="i in 4" :key="i" class="skeleton skeleton-soft h-40 rounded-lg" />
      </div>
      <div v-else-if="entries.length === 0" class="flex flex-col items-center gap-3 px-6 py-10 text-center text-sm text-slate-500 max-sm:mt-3 max-sm:rounded-lg max-sm:border max-sm:border-slate-200 max-sm:bg-white">
        <p>{{ meta.listed ? $t('saveTransfer.filters.empty') : $t('saveTransfer.empty') }}</p>
        <button
          v-if="elsewhere"
          type="button"
          class="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
          @click="update({ tier: null })"
        >
          {{ $t('saveTransfer.filters.elsewhere', { count: fmt(elsewhere) }, elsewhere) }}
        </button>
      </div>
      <!-- grid-cols-1 caps the column at the section's width: an implicit column grows to the longest (truncated) title. -->
      <div v-else class="grid grid-cols-1 gap-2.5 pt-3 transition-opacity sm:p-3 lg:grid-cols-2" :class="pending ? 'opacity-55' : ''" :aria-busy="pending">
        <ToolsSaveTransferEntryCard
          v-for="entry in entries"
          :key="entry.id"
          :entry="entry"
          :highlight="highlighted === entry.id"
        />
      </div>

      <div v-if="paged" class="flex flex-wrap items-center justify-between gap-3 px-0.5 py-3 sm:border-t sm:border-slate-100 sm:px-3">
        <p class="text-xs text-slate-500">{{ range }}</p>
        <Pagination :page="page" :total-pages="totalPages" :siblings="2" :href-for="pageHref" @update:page="changePage" />
      </div>
    </section>
  </div>
</template>
