<script setup lang="ts">
import { ArrowLeft, ChevronRight, CircleHelp, Loader, RefreshCw, ScanSearch, Search } from 'lucide'
import { usePlayCheck, type PlayCheckGame, type PlayCheckGames, type PlayCheckResult } from '~/services/playCheck'
import { ApiError } from '~/utils/ApiError'

/**
 * "Is this normal play?" — type a PSN ID, pick one of the player's popular
 * games, read how their trophy timeline compares with the platinum holders'.
 *
 * The URL holds the state (`?psnid=…&set=…`), so a result can be shared.
 * Everything loads in the browser: a result is per player and never indexed,
 * and the API's error codes (private profile, unknown player) arrive intact.
 */
const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const playCheck = usePlayCheck()
const errorText = useApiErrorText()
const { acceptLanguage } = usePreferences()

const query = computed(() => parsePlayCheckQuery(route.query))

useSeo({
  title: () => t('seo.playCheck.title'),
  description: () => t('seo.playCheck.description'),
  // The bare tool is a page; a player's result is not.
  noindex: () => Boolean(query.value.psnid),
})

const input = ref(query.value.psnid)
watch(() => query.value.psnid, (psnid) => { input.value = psnid })

const path = (q: Record<string, string | number>) => {
  const search = new URLSearchParams(Object.entries(q).map(([k, v]) => [k, String(v)])).toString()
  return search ? `/tools/play-check?${search}` : '/tools/play-check'
}
// A game that carries over saves keeps `save_import=1` in its link, so its result is scored (with a warning).
const gameLink = (game: PlayCheckGame) => path({ psnid: query.value.psnid, set: game.trophy_set.id, ...(game.save_import ? { save_import: 1 } : {}) })
const listLink = computed(() => path({ psnid: query.value.psnid }))

// The notice before a check (`ToolsPlayCheckNotice`). Accepting it keeps it
// away for 15 days (`playCheckNoticeValid`), remembered in localStorage; where
// storage is blocked (private modes) it is asked again on the next visit.
const noticeOpen = ref(false)
const noticeAccepted = ref(false)

function hasAcceptedNotice() {
  if (noticeAccepted.value) return true
  try {
    noticeAccepted.value = playCheckNoticeValid(localStorage.getItem(PLAY_CHECK_NOTICE_KEY), Date.now())
  }
  catch { /* storage blocked */ }
  return noticeAccepted.value
}

function acceptNotice() {
  noticeAccepted.value = true
  noticeOpen.value = false
  try {
    localStorage.setItem(PLAY_CHECK_NOTICE_KEY, playCheckNoticeStamp(Date.now()))
  }
  catch { /* storage blocked */ }
  onSubmit()
}

// "How it works" (`ToolsPlayCheckHow`) starts open on the bare tool, closed on
// a link that already names a player (a shared result). Checking a player or
// entering one of their games closes it and, once the answer has rendered,
// scrolls the page to it: `reveal` asks the load that ends next to call
// `revealResults`. `fromTop` is for a game link opened afresh, which scrolls
// only if nobody has moved the page yet (the reader, or the browser restoring
// a reload's position).
const howOpen = ref(!query.value.psnid)
let howSettlesAt = 0
let reveal: 'always' | 'fromTop' | null = null

function closeHow() {
  if (!howOpen.value) return
  howOpen.value = false
  howSettlesAt = Date.now() + PLAY_CHECK_HOW_FOLD_MS
}

function scrollToResults(behavior: ScrollBehavior) {
  document.getElementById('play-check-results')?.scrollIntoView({ block: 'start', behavior })
}

async function revealResults(onlyFromTop: boolean) {
  // Scroll only once the fold has finished closing, so the target has stopped moving.
  const wait = howSettlesAt - Date.now()
  if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait))
  await nextTick()
  if (onlyFromTop && window.scrollY > 0) return
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
  scrollToResults(reduceMotion ? 'auto' : 'smooth')
}

function onSubmit() {
  const psnid = input.value.trim()
  if (!isPsnid(psnid)) return
  if (!hasAcceptedNotice()) {
    noticeOpen.value = true
    return
  }
  closeHow()
  reveal = 'always'
  if (psnid === query.value.psnid && !query.value.set) {
    void loadGames()
    return
  }
  void router.push(localizeTo(path({ psnid })))
}

/**
 * Why a request failed, as what the page shows: the player's own state
 * (missing, banned, private) gets its own panel, anything else a message.
 */
type Failure = { kind: 'missing' } | { kind: 'banned' } | { kind: 'private' } | { kind: 'noGames' } | { kind: 'set' } | { kind: 'other'; text: string }
function failure(error: unknown): Failure {
  if (error instanceof ApiError) {
    if (error.code === 'USER_NOT_FOUND') return { kind: 'missing' }
    if (error.code === 'USER_BANNED') return { kind: 'banned' }
    if (error.code === 'PROFILE_NOT_PUBLIC') return { kind: 'private' }
    if (error.code === 'NO_GAME_RECORDS') return { kind: 'noGames' }
    if (error.code === 'TROPHY_SET_NOT_FOUND') return { kind: 'set' }
  }
  return { kind: 'other', text: errorText(error) ?? t('playCheck.failed') }
}

/**
 * One page of the games list: page `page` of `pages`, in the viewer's
 * `language` at the time. `first` is the list number of its first game, so
 * numbering runs on across pages (page 2 starts at 21). `supported` is how
 * many games the tool can check site-wide (null if the API didn't say).
 */
type GameList = PlayCheckGames & {
  total: number; page: number; pages: number; first: number; supported: number | null; language: string
  /** Loaded with the games that carry over saves; `saveImportTotal` of them exist, `checkable` games are the rest. */
  saveImport: boolean; saveImportTotal: number; checkable: number
}

// One loader per view; `generation` drops a response that a newer request has
// already replaced (typing a new ID while the old one is still loading).
const games = shallowRef<GameList | null>(null)
const result = shallowRef<PlayCheckResult | null>(null)
const failed = shallowRef<Failure | null>(null)
const loading = ref(false)
let generation = 0

async function load<T>(request: () => Promise<T>, apply: (value: T) => void) {
  const current = ++generation
  loading.value = true
  failed.value = null
  try {
    const value = await request()
    if (current === generation) apply(value)
  }
  catch (error) {
    if (current === generation) failed.value = failure(error)
  }
  finally {
    if (current === generation) {
      loading.value = false
      if (reveal) {
        const onlyFromTop = reveal === 'fromTop'
        reveal = null
        void revealResults(onlyFromTop)
      }
    }
  }
}

/** The page of the games list last asked for; a retry or a language change reloads it. */
let gamesPage = 1

// Games that carry over saves are left out of the list; the switch above the list
// shows them. Off by default and kept only in this page's state: every switch-on
// asks first (`ToolsPlayCheckSaveImportNotice`), and a reload or another player
// turns it off again.
const saveImport = ref(false)
const saveImportNoticeOpen = ref(false)

function toggleSaveImport() {
  if (!saveImport.value) {
    saveImportNoticeOpen.value = true
    return
  }
  saveImport.value = false
  void loadGames(1)
}

function confirmSaveImport() {
  saveImportNoticeOpen.value = false
  saveImport.value = true
  void loadGames(1)
}

function loadGames(page = 1) {
  const psnid = query.value.psnid
  const language = acceptLanguage.value
  const withSaveImport = saveImport.value
  gamesPage = page
  return load(() => playCheck.games(psnid, page, withSaveImport), ({ data, meta }) => {
    // Past the last page (games dropped out since the pager was drawn): go to the first.
    if (data.games.length === 0 && page > 1) return void loadGames(1)
    const first = (page - 1) * (meta?.per_page ?? data.games.length) + 1
    const total = meta?.total ?? data.games.length
    const saveImportTotal = meta?.save_import_total ?? 0
    games.value = {
      ...data, total, page, pages: Math.max(1, meta?.total_pages ?? 1), first, supported: meta?.supported_total ?? null, language,
      saveImport: withSaveImport, saveImportTotal, checkable: withSaveImport ? total - saveImportTotal : total,
    }
  })
}

// Paging keeps the current page on screen (dimmed) until the next one arrives,
// and brings the top of the list into view.
function changePage(page: number) {
  void loadGames(page)
  scrollToResults('auto')
}

function loadResult() {
  const { psnid, set } = query.value
  if (!set) return
  result.value = null
  return load(() => playCheck.check(psnid, set, query.value.saveImport), (value) => { result.value = value })
}

function refresh() {
  const { psnid, set } = query.value
  if (!psnid) {
    generation++
    games.value = null
    result.value = null
    failed.value = null
    loading.value = false
    return
  }
  if (set) return loadResult()
  const list = games.value
  if (list?.user.psnid.toLowerCase() !== psnid.toLowerCase()) {
    games.value = null
    saveImport.value = false   // another player starts with the games that carry over saves hidden
    return loadGames(1)
  }
  // Back from one of the games: keep the page as it was (and where the reader
  // was on it). Checking the player again from the form starts at page 1.
  if (list?.language === acceptLanguage.value && !failed.value && !loading.value) return
  // A retry or a new language: the same page again.
  return loadGames(gamesPage)
}

onMounted(() => {
  // The first run is the page opening; Vue hands it `[]` as the old values, not undefined.
  let opening = true
  watch([() => query.value.psnid, () => query.value.set, acceptLanguage, () => query.value.saveImport], ([, set], [, previousSet]) => {
    // Entering a game: from the list, another game, back/forward, or a link opened afresh.
    const entering = set !== null && (opening || set !== previousSet)
    if (entering) {
      closeHow()
      reveal = opening ? 'fromTop' : 'always'
    }
    void refresh()
    // From inside the page, jump at once to where the result will appear, so the
    // wait isn't spent wherever the long games list had been scrolled to.
    if (entering && !opening) void nextTick(() => scrollToResults('auto'))
    opening = false
  }, { immediate: true })
})

const platinumGoal = computed(() => fmt(PLAY_CHECK_MIN_PLATINUM))

/**
 * The hint by the list's total: how many games the tool covers site-wide, then
 * which of them count for this player (and, for screen readers, all as one line).
 */
const supportedText = computed(() => games.value?.supported == null ? '' : t('playCheck.games.criteria.supported', { count: fmt(games.value.supported) }))
const criteria = computed(() => [
  t('playCheck.games.criteria.platinum', { count: platinumGoal.value }),
  t('playCheck.games.criteria.owned'),
  t('playCheck.games.criteria.excluded'),
])
const criteriaLabel = computed(() => [supportedText.value, t('playCheck.games.criteria.intro'), ...criteria.value].filter(Boolean).join(' '))
</script>

<template>
  <div class="space-y-4">
    <nav :aria-label="$t('common.breadcrumb')" class="flex min-w-0 items-center gap-1.5 text-xs text-slate-400">
      <AppLink to="/tools" class="shrink-0 transition hover:text-slate-900">{{ $t('tools.title') }}</AppLink>
      <LucideIcon :icon="ChevronRight" class="size-3 shrink-0" />
      <span class="truncate text-slate-600" aria-current="page">{{ $t('playCheck.title') }}</span>
    </nav>

    <section class="rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <!-- Icon and title on one line; on a phone the intro takes the full width under them. -->
      <div class="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 sm:gap-x-3.5">
        <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-slate-900 text-white sm:row-span-2 sm:size-10 sm:self-start">
          <LucideIcon :icon="ScanSearch" class="size-5" />
        </span>
        <h1 class="text-base font-semibold text-slate-900">{{ $t('playCheck.title') }}</h1>
        <p class="col-span-2 mt-2 text-sm leading-6 text-slate-500 sm:col-span-1 sm:col-start-2 sm:mt-1">{{ $t('playCheck.intro') }}</p>
      </div>

      <form class="mt-4 flex gap-2" @submit.prevent="onSubmit">
        <label class="relative flex-1">
          <span class="sr-only">PSN ID</span>
          <LucideIcon
            :icon="Search"
            class="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400"
          />
          <input
            v-model="input"
            type="text"
            placeholder="PSN ID"
            maxlength="16"
            autocapitalize="off"
            autocomplete="off"
            spellcheck="false"
            class="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-2.5 text-xs text-slate-900 transition placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
          >
        </label>
        <button
          type="submit"
          :disabled="!isPsnid(input) || loading"
          class="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-sm shadow-slate-900/30 transition hover:bg-slate-800 active:bg-slate-950 disabled:opacity-40 disabled:hover:bg-slate-900"
        >
          <LucideIcon :icon="loading ? Loader : ScanSearch" class="size-3.5" :class="{ 'animate-spin': loading }" />
          {{ $t('playCheck.submit') }}
        </button>
      </form>

      <!-- How the check works, right under the input: open on the bare tool; a check closes it. -->
      <ToolsPlayCheckHow v-model:open="howOpen" />
      <ToolsPlayCheckNotice v-model:open="noticeOpen" @accept="acceptNotice" />
    </section>

    <!-- Where a check scrolls to; scroll-mt clears the fixed top bar. -->
    <div v-if="query.psnid" id="play-check-results" class="scroll-mt-20 space-y-4">
      <!-- The player can't be shown at all: same wording as their profile. -->
      <ProfileUnavailable
        v-if="failed?.kind === 'missing' || failed?.kind === 'banned'"
        :kind="failed.kind"
        :psnid="query.psnid"
      />
      <PrivateProfileNotice v-else-if="failed?.kind === 'private'">
        {{ $t('playCheck.private') }}
      </PrivateProfileNotice>
      <!-- Known to the site, but nothing synced (or everything hidden): offer a sync. -->
      <div v-else-if="failed?.kind === 'noGames'" class="flex flex-col items-center gap-3 rounded-lg border border-dashed border-slate-200 px-6 py-8 text-center">
        <p class="text-sm leading-6 text-slate-600">{{ $t('playCheck.noGames', { psnid: query.psnid }) }}</p>
        <AppLink
          to="/sync"
          :state="navState('syncPsnid', query.psnid)"
          class="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800"
        >
          <LucideIcon :icon="RefreshCw" class="size-3.5" />{{ $t('playCheck.syncFirst') }}
        </AppLink>
      </div>
      <div v-else-if="failed" class="flex flex-col items-center gap-3 rounded-lg border border-dashed border-slate-200 px-6 py-8 text-center text-sm text-slate-500">
        <p>{{ failed.kind === 'set' ? $t('playCheck.setNotFound') : failed.text }}</p>
        <button
          v-if="failed.kind === 'other'"
          type="button"
          class="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
          @click="refresh"
        >
          {{ $t('common.retry') }}
        </button>
        <AppLink v-else :to="listLink" class="text-xs font-medium text-sky-700 hover:underline">{{ $t('playCheck.backToGames') }}</AppLink>
      </div>

      <!-- A result for one game. -->
      <template v-else-if="query.set">
        <AppLink :to="listLink" class="inline-flex items-center gap-1 text-xs font-medium text-slate-500 transition hover:text-slate-900">
          <LucideIcon :icon="ArrowLeft" class="size-3.5" />{{ $t('playCheck.backToGames') }}
        </AppLink>
        <ToolsPlayCheckResult v-if="result" :result="result" />
        <div v-else class="h-72 animate-pulse rounded-lg border border-slate-200 bg-white" />
      </template>

      <!-- The player's games that can be checked. -->
      <section v-else-if="games" class="rounded-lg border border-slate-200 bg-white shadow-sm">
        <header class="flex items-center gap-3 border-b border-slate-100 px-4 py-3">
          <UserAvatar :psnid="games.user.psnid" :src="games.user.avatar_url" class="size-8 shrink-0" />
          <div class="min-w-0 flex-1">
            <AppLink :to="`/p/${games.user.psnid}`" class="truncate text-sm font-semibold text-slate-900 hover:underline">{{ games.user.psnid }}</AppLink>
            <p class="flex items-center gap-1 text-xs text-slate-500">
              {{ $t('playCheck.games.heading', { count: games.checkable }) }}
              <Tooltip placement="bottom">
                <button
                  type="button"
                  class="inline-flex size-4 items-center justify-center rounded-full text-slate-400 transition hover:text-slate-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
                  :aria-label="criteriaLabel"
                  @click="($event.currentTarget as HTMLButtonElement).focus()"
                >
                  <LucideIcon :icon="CircleHelp" class="size-3.5" />
                </button>
                <template #content>
                  <span v-if="supportedText" class="mb-1.5 block border-b border-white/15 pb-1.5 leading-5">{{ supportedText }}</span>
                  <span class="block leading-5">{{ $t('playCheck.games.criteria.intro') }}</span>
                  <span v-for="line in criteria" :key="line" class="mt-0.5 flex gap-1.5 leading-5 font-normal text-white/80">
                    <span aria-hidden="true">·</span><span>{{ line }}</span>
                  </span>
                </template>
              </Tooltip>
            </p>
          </div>
        </header>
        <!-- The switch for the games that carry over saves, and the heading of the column of
             totals below (each box names itself "total" to screen readers): centred over the
             boxes, which end where the row's chevron begins. The switch is always there; with
             none of these games it reads 0 and can't be turned on (only off, if it already is). -->
        <div class="flex items-center gap-3 border-b border-slate-100 bg-slate-50/70 px-4 py-2">
          <button
            type="button"
            role="switch"
            :aria-checked="saveImport"
            :disabled="loading || (!saveImport && !games.saveImportTotal)"
            class="inline-flex min-w-0 items-center gap-2 rounded-md text-xs font-medium text-slate-600 transition enabled:hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 disabled:cursor-not-allowed disabled:opacity-60"
            @click="toggleSaveImport"
          >
            <span class="relative h-5 w-9 shrink-0 rounded-full transition-colors" :class="saveImport ? 'bg-slate-900' : 'bg-slate-300'">
              <span class="absolute top-0.5 size-4 rounded-full bg-white shadow transition-all" :class="saveImport ? 'left-4.5' : 'left-0.5'" />
            </span>
            <span class="min-w-0 text-left">{{ $t('playCheck.games.saveImport.toggle') }}</span>
            <span class="inline-flex h-4.5 shrink-0 items-center rounded-full bg-slate-200/80 px-1.5 text-[11px] font-semibold tabular-nums text-slate-600">{{ fmt(games.saveImportTotal) }}</span>
          </button>
          <!-- What these games are: outside the switch, so a tap here doesn't flip it. -->
          <Tooltip placement="bottom">
            <button
              type="button"
              class="-ml-1 inline-flex size-4 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:text-slate-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
              :aria-label="$t('playCheck.games.saveImport.help')"
              @click="($event.currentTarget as HTMLButtonElement).focus()"
            >
              <LucideIcon :icon="CircleHelp" class="size-3.5" />
            </button>
            <template #content>
              <span class="block leading-5 font-normal">{{ $t('playCheck.games.saveImport.help') }}</span>
            </template>
          </Tooltip>
          <span v-if="games.games.length" class="mr-7 ml-auto flex min-w-18 shrink-0 flex-col items-center text-center" aria-hidden="true">
            <span class="text-[11px] leading-4 font-medium text-slate-500">{{ $t('playCheck.games.scoreHeading') }}</span>
            <span class="whitespace-nowrap text-[10px] leading-3.5 text-slate-400">{{ $t('playCheck.games.lowerIsBetter') }}</span>
          </span>
        </div>
        <p v-if="games.games.length === 0" class="px-4 py-8 text-center text-sm leading-6 text-slate-500">
          {{ $t('playCheck.games.empty', { count: platinumGoal }) }}
        </p>
        <ul v-else class="divide-y divide-slate-100 transition-opacity" :class="{ 'opacity-50': loading }">
          <li v-for="(game, index) in games.games" :key="game.trophy_set.id">
            <AppLink :to="gameLink(game)" class="group flex items-center gap-3 px-4 py-2.5 transition hover:bg-slate-50">
              <!-- The game's place in the list, like the trophy numbers in a result's timeline. -->
              <span class="w-8 shrink-0 text-right text-xs font-semibold tabular-nums text-slate-400">#{{ games.first + index }}</span>
              <div class="relative flex h-11 w-20 shrink-0 items-center justify-center">
                <TrophySetImage :src="game.trophy_set.icon_url" :alt="game.trophy_set.name" :platform="game.trophy_set.platform" />
              </div>
              <div class="min-w-0 flex-1">
                <p class="truncate text-sm font-medium text-slate-900 group-hover:text-sky-700">{{ game.trophy_set.name }}</p>
                <div class="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                  <span
                    v-for="platform in game.trophy_set.platform"
                    :key="platform"
                    class="inline-flex h-4 items-center rounded px-1.5 text-[10px] font-bold leading-none"
                    :class="platformBadgeClass(platform)"
                  >{{ platformLabel(platform) }}</span>
                  <span
                    v-if="game.save_import"
                    class="inline-flex items-center rounded bg-amber-50 px-1.5 py-px text-[10px] font-semibold leading-3.5 text-amber-700 ring-1 ring-inset ring-amber-200"
                  >{{ $t('playCheck.games.saveImport.tag') }}</span>
                  <span class="tabular-nums">{{ game.progress }}%</span>
                  <LocalTime :value="game.last_earned_at" format="day" class="text-slate-400" />
                </div>
              </div>
              <ToolsPlayCheckGameScore v-if="game.score != null && game.verdict" :score="game.score" :verdict="game.verdict" />
              <LucideIcon :icon="ChevronRight" class="size-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-slate-500" />
            </AppLink>
          </li>
        </ul>
        <div v-if="games.games.length" class="border-t border-slate-100 px-4 py-3">
          <Pagination :page="games.page" :total-pages="games.pages" :siblings="2" @update:page="changePage" />
        </div>
      </section>
      <div v-else class="h-48 animate-pulse rounded-lg border border-slate-200 bg-white" />
      <ToolsPlayCheckSaveImportNotice v-model:open="saveImportNoticeOpen" @confirm="confirmSaveImport" />
    </div>

    <ToolsFeedbackCard tool="playCheck" class="mt-4" />
  </div>
</template>
