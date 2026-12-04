<script setup lang="ts">
import { ArrowRight, Languages, MessageSquarePlus, Percent, Check, Gamepad2, Trophy } from 'lucide'
import type { DisplayDensity, RateBasis, TrophyLangPref } from '~/composables/usePreferences'
import type { SelectOption } from '~/types/select'

/**
 * Site preferences drawer. Open via `v-model:open`. A card at the top opens
 * the feedback form (the drawer closes first, discarding unsaved changes as
 * Cancel would).
 */
const open = defineModel<boolean>('open', { default: false })

const {
  trophyLang,
  rateBasis,
  profileGameDensity,
  trophyDensity,
  saveTrophyLang,
  saveRateBasis,
  saveDensity,
} = usePreferences()
const { t } = useI18n()
const toast = useToast()
const feedback = useFeedbackComposer()

async function openFeedback() {
  open.value = false
  // Once the drawer has released the page's scroll lock, so the dialog's own lock holds.
  await nextTick()
  feedback.show()
}

// Edit local drafts so nothing commits until save; re-sync on each open.
const draft = ref<TrophyLangPref>({ ...trophyLang.value })
const rateDraft = ref<RateBasis>(rateBasis.value)
const densityDraft = reactive({ profileGame: profileGameDensity.value, trophy: trophyDensity.value })
watch(open, (v) => {
  if (v) {
    draft.value = { ...trophyLang.value }
    rateDraft.value = rateBasis.value
    densityDraft.profileGame = profileGameDensity.value
    densityDraft.trophy = trophyDensity.value
  }
})

const rateBasisOptions: { value: RateBasis; label: string }[] = [
  { value: 'psn', label: 'PSN' },
  { value: 'psray', label: 'PSRay' },
]

const densityOptions: DisplayDensity[] = ['dense', 'compact', 'standard']
// Row density is set per list: profile recently-played games, then trophy rows.
const densityLists = [
  { kind: 'profileGame', i18n: 'profile', icon: Gamepad2 },
  { kind: 'trophy', i18n: 'trophy', icon: Trophy },
] as const

// English names deliberately: this list picks the language the *API* should
// answer in, and PSN's own codes read the same way to everyone.
const languages = TROPHY_LANGUAGE_CODES.map(code => ({
  code,
  label: `${langNameEn(code)} (${code})`,
}))
const primaryOptions = computed<SelectOption[]>(() => [
  { value: '', label: t('settings.prefs.lang.unset') },
  ...languages.map(l => ({ value: l.code, label: l.label })),
])
const secondaryOptions = computed(() => primaryOptions.value.map(o => ({ ...o, disabled: o.value !== '' && o.value === draft.value.primary })))

// The only invalid combination is picking the same code twice; leaving both
// unset is allowed — on save it collapses into turning the preference off.
const sameLanguage = computed(
  () => !!draft.value.primary && draft.value.primary === draft.value.secondary,
)
const invalid = computed(() => draft.value.enabled && sameLanguage.value)

const error = computed(() => {
  if (!draft.value.enabled) return ''
  if (sameLanguage.value) return t('settings.prefs.lang.sameError')
  return ''
})

function save() {
  if (invalid.value) return
  // Drop unset slots (and any dupe) and promote what remains: with the toggle
  // on but no language chosen, the preference saves as disabled — same as
  // flipping the switch off.
  const [primary = '', secondary = ''] = [...new Set([draft.value.primary, draft.value.secondary].filter(Boolean))]
  saveTrophyLang(
    draft.value.enabled && primary
      ? { enabled: true, primary, secondary }
      : { enabled: false, primary: '', secondary: '' },
  )
  saveRateBasis(rateDraft.value)
  for (const { kind } of densityLists) saveDensity(kind, densityDraft[kind])
  open.value = false
  toast.success({
    title: t('settings.prefs.saved.title'),
    description: t('settings.prefs.saved.description'),
  })
}
</script>

<template>
  <Drawer v-model:open="open" side="right" :title="$t('settings.prefs.title')">
    <div class="space-y-6 p-5">
      <!-- Feedback: the whole card opens the form. -->
      <button
        type="button"
        class="group flex w-full items-center gap-2.5 rounded-xl border border-sky-200 bg-linear-to-r from-sky-50 to-white px-3 py-2.5 text-left transition hover:border-sky-300 hover:from-sky-100/70"
        @click="openFeedback"
      >
        <span class="grid size-8 shrink-0 place-items-center rounded-lg bg-slate-900 text-white">
          <LucideIcon :icon="MessageSquarePlus" class="size-4" />
        </span>
        <span class="min-w-0 flex-1">
          <span class="block text-[13px] font-semibold text-slate-900">{{ $t('settings.prefs.feedback.title') }}</span>
          <span class="block text-[11.5px] leading-4 text-slate-500">{{ $t('settings.prefs.feedback.hint') }}</span>
        </span>
        <span class="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap text-xs font-semibold text-sky-700 group-hover:text-sky-900">
          {{ $t('feedback.form.title') }}
          <LucideIcon :icon="ArrowRight" class="size-3 transition group-hover:translate-x-0.5 motion-reduce:transition-none" />
        </span>
      </button>

      <!-- Trophy language preference -->
      <section>
        <div class="flex items-start justify-between gap-3">
          <div class="flex items-start gap-2.5">
            <span class="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500">
              <LucideIcon :icon="Languages" class="size-4.5" />
            </span>
            <div>
              <h3 class="text-sm font-semibold text-slate-900">{{ $t('settings.prefs.lang.title') }}</h3>
              <p class="mt-0.5 text-xs leading-relaxed text-slate-500">
                {{ $t('settings.prefs.lang.hint') }}
              </p>
            </div>
          </div>

          <!-- Enable toggle -->
          <button
            type="button"
            role="switch"
            :aria-checked="draft.enabled"
            class="mt-0.5 shrink-0"
            @click="draft.enabled = !draft.enabled"
          >
            <span class="relative block h-5 w-9 rounded-full transition-colors" :class="draft.enabled ? 'bg-slate-900' : 'bg-slate-300'">
              <span class="absolute top-0.5 size-4 rounded-full bg-white shadow transition-all" :class="draft.enabled ? 'left-4.5' : 'left-0.5'" />
            </span>
          </button>
        </div>

        <!-- Language selectors -->
        <div v-if="draft.enabled" class="mt-4 space-y-3">
          <label class="block">
            <span class="mb-1 block text-xs font-medium text-slate-600">{{ $t('settings.prefs.lang.primary') }}</span>
            <SelectMenu v-model="draft.primary" :options="primaryOptions" searchable class="w-full" />
          </label>

          <label class="block">
            <span class="mb-1 block text-xs font-medium text-slate-600">{{ $t('settings.prefs.lang.secondary') }}</span>
            <SelectMenu v-model="draft.secondary" :options="secondaryOptions" searchable class="w-full" />
          </label>

          <p v-if="error" class="text-xs font-medium text-rose-500">{{ error }}</p>
        </div>
      </section>

      <!-- Row density, per list -->
      <section v-for="list in densityLists" :key="list.kind">
        <div class="flex items-start gap-2.5">
          <span class="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500">
            <LucideIcon :icon="list.icon" class="size-4.5" />
          </span>
          <div class="min-w-0 flex-1">
            <h3 class="text-sm font-semibold text-slate-900">{{ $t(`settings.prefs.density.${list.i18n}.title`) }}</h3>
            <p class="mt-0.5 text-xs leading-relaxed text-slate-500">
              {{ $t(`settings.prefs.density.${list.i18n}.hint`) }}
            </p>
            <div class="mt-3 grid grid-cols-3 rounded-lg bg-slate-100 p-0.5">
              <button
                v-for="density in densityOptions"
                :key="density"
                type="button"
                :aria-pressed="densityDraft[list.kind] === density"
                class="min-w-0 rounded-md px-1 py-1.5 text-xs font-medium transition"
                :class="densityDraft[list.kind] === density ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'"
                @click="densityDraft[list.kind] = density"
              >
                {{ $t(`settings.prefs.density.options.${density}`) }}
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- Trophy earn-rate basis -->
      <section>
        <div class="flex items-start gap-2.5">
          <span class="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500">
            <LucideIcon :icon="Percent" class="size-4.5" />
          </span>
          <div class="min-w-0 flex-1">
            <h3 class="text-sm font-semibold text-slate-900">{{ $t('settings.prefs.rate.title') }}</h3>
            <p class="mt-0.5 text-xs leading-relaxed text-slate-500">
              {{ $t('settings.prefs.rate.hint') }}
            </p>
            <div class="mt-3 inline-flex rounded-lg bg-slate-100 p-0.5">
              <button
                v-for="opt in rateBasisOptions"
                :key="opt.value"
                type="button"
                class="rounded-md px-3.5 py-1 text-sm font-medium transition"
                :class="rateDraft === opt.value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'"
                @click="rateDraft = opt.value"
              >
                {{ opt.label }}
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>

    <template #footer>
      <div class="flex items-center justify-end gap-2">
        <button
          type="button"
          class="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          @click="open = false"
        >
          {{ $t('common.cancel') }}
        </button>
        <button
          type="button"
          :disabled="invalid"
          class="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-40"
          @click="save"
        >
          <LucideIcon :icon="Check" class="size-4" stroke-width="2.5" />
          {{ $t('common.save') }}
        </button>
      </div>
    </template>
  </Drawer>
</template>
