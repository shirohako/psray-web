<script setup lang="ts">
import { ScanSearch } from 'lucide'

/**
 * Shown before a browser's first check: a few points to tick, all of them,
 * before the check goes on, each with its own drawing (`Art`). The page
 * remembers the acceptance (`PLAY_CHECK_NOTICE_KEY`), so it is asked once.
 */
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ accept: [] }>()

type Item = 'reference' | 'basis' | 'coverage' | 'feedback'
const ITEMS: Item[] = ['reference', 'basis', 'coverage', 'feedback']
const checked = reactive<Record<Item, boolean>>({ reference: false, basis: false, coverage: false, feedback: false })
const platinumGoal = computed(() => fmt(PLAY_CHECK_MIN_PLATINUM))
const count = computed(() => ITEMS.filter(item => checked[item]).length)
const ready = computed(() => count.value === ITEMS.length)
</script>

<template>
  <Dialog v-model:open="open" size="2xl" :title="$t('playCheck.notice.title')">
    <div class="p-4 sm:p-5">
      <p class="text-sm leading-6 text-slate-500">{{ $t('playCheck.notice.lead') }}</p>
      <ul class="mt-3 space-y-2.5">
        <li v-for="item in ITEMS" :key="item">
          <!-- The whole card toggles; once ticked it lifts onto white with a dark edge. -->
          <label
            class="flex cursor-pointer items-center gap-3.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3 transition hover:border-slate-300 has-checked:border-slate-900 has-checked:bg-white has-checked:shadow-sm sm:p-3.5"
          >
            <ToolsPlayCheckArt :kind="item" size="size-10 sm:size-12" />
            <span class="min-w-0 flex-1">
              <span class="block text-sm font-semibold leading-5 text-slate-900">{{ $t(`playCheck.notice.${item}.title`) }}</span>
              <span class="mt-0.5 block text-[13px] leading-5 text-slate-500">
                <i18n-t v-if="item === 'feedback'" keypath="playCheck.notice.feedback.body" scope="global">
                  <template #link>
                    <AppLink
                      to="/feedback"
                      target="_blank"
                      rel="noopener"
                      class="font-medium text-sky-700 underline-offset-2 hover:underline"
                      @click.stop
                    >
                      {{ $t('playCheck.notice.feedbackLink') }}
                    </AppLink>
                  </template>
                </i18n-t>
                <template v-else>{{ $t(`playCheck.notice.${item}.body`, { count: platinumGoal }) }}</template>
              </span>
            </span>
            <UiCheckbox1 v-model="checked[item]" />
          </label>
        </li>
      </ul>
    </div>
    <template #footer>
      <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <!-- How many are ticked: three short bars and a count. -->
        <div class="flex items-center gap-2 text-xs tabular-nums text-slate-500" aria-live="polite">
          <span class="flex gap-1" aria-hidden="true">
            <span
              v-for="(item, index) in ITEMS"
              :key="item"
              class="h-1 w-4 rounded-full transition-colors"
              :class="index < count ? 'bg-slate-900' : 'bg-slate-200'"
            />
          </span>
          {{ $t('playCheck.notice.progress', { checked: count, total: ITEMS.length }) }}
        </div>
        <div class="ml-auto flex gap-2">
          <button
            type="button"
            class="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100"
            @click="open = false"
          >
            {{ $t('common.cancel') }}
          </button>
          <button
            type="button"
            :disabled="!ready"
            class="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-slate-900"
            @click="emit('accept')"
          >
            <LucideIcon :icon="ScanSearch" class="size-4" />{{ $t('playCheck.notice.continue') }}
          </button>
        </div>
      </div>
    </template>
  </Dialog>
</template>
