<script setup lang="ts">
import { Search } from 'lucide'

/**
 * A PSN ID box that asks the series page to show that player's progress.
 * `dark` is for a dark ground (the series page's hero).
 */
defineProps<{ dark?: boolean }>()
const emit = defineEmits<{ view: [psnid: string] }>()

const id = useId()
const input = ref('')

function submit() {
  const value = input.value.trim()
  if (value) emit('view', value)
  input.value = ''
}
</script>

<template>
  <form class="relative w-full sm:w-56" role="search" @submit.prevent="submit">
    <label :for="id" class="sr-only">{{ $t('series.viewer.label') }}</label>
    <input
      :id="id"
      v-model="input"
      type="text"
      maxlength="32"
      autocomplete="off"
      spellcheck="false"
      :placeholder="$t('series.viewer.placeholder')"
      class="h-8 w-full rounded-md border pl-2.5 pr-9 text-xs outline-none transition"
      :class="dark
        ? 'border-white/15 bg-white/[0.08] text-white placeholder:text-slate-400 focus:border-white/40 focus:ring-2 focus:ring-white/10'
        : 'border-slate-200 bg-white placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-100'"
    />
    <button
      type="submit"
      class="absolute right-1 top-1 grid size-6 place-items-center rounded transition"
      :class="dark ? 'bg-white text-slate-900 hover:bg-slate-200' : 'bg-slate-900 text-white hover:bg-slate-700'"
      :aria-label="$t('series.viewer.submit')"
    >
      <LucideIcon :icon="Search" class="size-3.5" />
    </button>
  </form>
</template>
