<script setup lang="ts">
import { ArrowUp, MessageSquarePlus, Plus, X } from 'lucide'
import type { IconNode } from 'lucide'

/**
 * One square button in the bottom-right corner of every public page, after
 * the "rightside" stack on butterfly.js.org. It shows how far down the page
 * the reader is (a "+" on a page too short to scroll) and unfolds the
 * actions above it, turning into "×" while open:
 *   - back to top, once the page is scrolled;
 *   - feedback, except on the feedback pages, which have their own button.
 * Escape, a click elsewhere or a page change folds it again.
 *
 * As on butterfly, it stays out of the way at the top of the page and slides
 * in from the right once the reader scrolls down; a page too short to scroll
 * shows it at once, so feedback is never out of reach. With nothing to
 * unfold it isn't shown at all.
 * Sits below the mobile menu backdrop and dialogs (z-30 / z-50).
 */

/** Scrolled past this many pixels, the button slides in (as on butterfly). */
const SHOW_AFTER = 56

const BUTTON = 'pointer-events-auto grid size-8 place-items-center rounded-md bg-slate-900 text-white shadow-md shadow-slate-900/20 ring-1 ring-white/10 transition duration-200 hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-900/25 motion-reduce:transition-none sm:size-9 sm:rounded-lg'

interface Action { key: string; icon: IconNode; label: string; run: () => void }

const { t } = useI18n()
const route = useRoute()
const root = ref<HTMLElement>()
const menuOpen = ref(false)
// Shared, so a page can open this same dialog (see useFeedbackComposer).
const { open: feedbackOpen } = useFeedbackComposer()
/** Scrolled past SHOW_AFTER. */
const scrolled = ref(false)
/** The page is too short to scroll past SHOW_AFTER. */
const short = ref(false)
/** The page scrolls at all, so a percentage means something. */
const scrollable = ref(false)
const percent = ref(0)

const showFeedback = computed(() => route.path !== '/feedback' && !route.path.startsWith('/feedback/'))
// The dialog itself is wanted on every page but the feedback list, which hosts its own (to refresh
// the list): the settings drawer and the tool pages open it through useFeedbackComposer().
const hostsDialog = computed(() => route.path !== '/feedback')

/** Top to bottom, so back to top sits right above the button. */
const actions = computed<Action[]>(() => [
  ...(showFeedback.value ? [{ key: 'feedback', icon: MessageSquarePlus, label: t('feedback.button'), run: openFeedback }] : []),
  ...(scrolled.value ? [{ key: 'top', icon: ArrowUp, label: t('common.backToTop'), run: backToTop }] : []),
])
const shown = computed(() => (scrolled.value || short.value) && actions.value.length > 0)

watch(() => route.fullPath, () => { menuOpen.value = false })
watch(shown, (isShown) => { if (!isShown) menuOpen.value = false })

function openFeedback() {
  menuOpen.value = false
  feedbackOpen.value = true
}
function backToTop() {
  menuOpen.value = false
  scrollToTop()
}

let frame = 0
let resizes: ResizeObserver | undefined
function measure() {
  frame = 0
  const top = window.scrollY
  const height = document.documentElement.scrollHeight
  scrolled.value = top > SHOW_AFTER
  short.value = height <= window.innerHeight + SHOW_AFTER
  scrollable.value = height > window.innerHeight
  percent.value = scrollPercent(top, height, window.innerHeight)
}
function onScroll() {
  if (!frame) frame = requestAnimationFrame(measure)
}
function onPointerDown(event: PointerEvent) {
  if (menuOpen.value && !root.value?.contains(event.target as Node)) menuOpen.value = false
}
function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') menuOpen.value = false
}

onMounted(() => {
  measure()
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onScroll, { passive: true })
  // Pages grow and shrink as their data loads, without a scroll to tell us.
  resizes = new ResizeObserver(onScroll)
  resizes.observe(document.body)
  document.addEventListener('pointerdown', onPointerDown)
  document.addEventListener('keydown', onKeydown)
})
onBeforeUnmount(() => {
  if (frame) cancelAnimationFrame(frame)
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('resize', onScroll)
  resizes?.disconnect()
  document.removeEventListener('pointerdown', onPointerDown)
  document.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div
    ref="root"
    class="pointer-events-none fixed bottom-4 right-4 z-20 flex flex-col items-end gap-1.5 transition duration-300 ease-out motion-reduce:transition-none sm:bottom-5 sm:right-5"
    :class="{ 'translate-x-16 opacity-0': !shown }"
    :inert="!shown"
  >
    <!-- The actions, unfolded above the button: slide in from the right -->
    <Transition
      enter-active-class="transition duration-200 ease-out motion-reduce:transition-none"
      enter-from-class="translate-x-4 opacity-0"
      leave-active-class="transition duration-150 ease-in motion-reduce:transition-none"
      leave-to-class="translate-x-4 opacity-0"
    >
      <div v-if="menuOpen" class="flex flex-col items-end gap-1.5">
        <button
          v-for="action in actions"
          :key="action.key"
          type="button"
          class="group relative"
          :class="BUTTON"
          :aria-label="action.label"
          @click="action.run"
        >
          <LucideIcon :icon="action.icon" class="size-3.5 sm:size-4" />
          <!-- Name beside the icon: on hover or keyboard focus; always on touch screens, which can't hover -->
          <span
            class="pointer-events-none absolute right-full top-1/2 mr-2 -translate-y-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-xs font-medium text-white opacity-0 shadow-md shadow-slate-900/20 transition group-hover:opacity-100 group-focus-visible:opacity-100 pointer-coarse:opacity-100 motion-reduce:transition-none"
            aria-hidden="true"
          >{{ action.label }}</span>
        </button>
      </div>
    </Transition>

    <!-- The button: the percentage (or "+") and the "×" share one cell and swap while open -->
    <button
      type="button"
      :class="BUTTON"
      :aria-expanded="menuOpen"
      :aria-label="menuOpen ? $t('common.close') : $t('common.moreActions')"
      @click="menuOpen = !menuOpen"
    >
      <span
        v-if="scrollable"
        class="text-[11px] font-semibold tabular-nums transition duration-200 [grid-area:1/1] motion-reduce:transition-none sm:text-xs"
        :class="{ 'scale-75 opacity-0': menuOpen }"
        aria-hidden="true"
      >{{ percent }}</span>
      <LucideIcon
        v-else
        :icon="Plus"
        class="size-4 transition duration-200 [grid-area:1/1] motion-reduce:transition-none sm:size-4.5"
        :class="{ 'rotate-90 opacity-0': menuOpen }"
      />
      <LucideIcon
        :icon="X"
        class="size-4 transition duration-200 [grid-area:1/1] motion-reduce:transition-none sm:size-4.5"
        :class="menuOpen ? 'rotate-0 opacity-100' : '-rotate-90 opacity-0'"
      />
    </button>
  </div>

  <FeedbackComposerDialog v-if="hostsDialog" v-model:open="feedbackOpen" />
</template>
