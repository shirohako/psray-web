<script setup lang="ts">
/**
 * Asked every time the games list is about to show the games that carry over
 * saves (normally left out): their verdicts follow the players who didn't
 * carry a save over, so a carried-over save almost always "stands out". Laid
 * out like the notice before a check (`Notice`), one drawing per point, but
 * with nothing to tick. Cancel keeps them hidden; nothing is remembered.
 */
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ confirm: [] }>()

const ITEMS = ['carry', 'standsOut', 'notCheating'] as const
</script>

<template>
  <Dialog v-model:open="open" size="2xl" :title="$t('playCheck.games.saveImport.dialog.title')">
    <div class="p-4 sm:p-5">
      <p class="text-sm leading-6 text-slate-500">{{ $t('playCheck.games.saveImport.dialog.lead') }}</p>
      <ul class="mt-3 space-y-2.5">
        <li
          v-for="item in ITEMS"
          :key="item"
          class="flex items-center gap-3.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3 sm:p-3.5"
        >
          <ToolsPlayCheckArt :kind="item" size="size-10 sm:size-12" />
          <span class="min-w-0 flex-1">
            <span class="block text-sm font-semibold leading-5 text-slate-900">{{ $t(`playCheck.games.saveImport.dialog.items.${item}.title`) }}</span>
            <span class="mt-0.5 block text-[13px] leading-5 text-slate-500">{{ $t(`playCheck.games.saveImport.dialog.items.${item}.body`) }}</span>
          </span>
        </li>
      </ul>
    </div>
    <template #footer>
      <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p class="text-xs leading-5 text-slate-500">{{ $t('playCheck.games.saveImport.dialog.note') }}</p>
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
            class="rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800"
            @click="emit('confirm')"
          >
            {{ $t('playCheck.games.saveImport.dialog.confirm') }}
          </button>
        </div>
      </div>
    </template>
  </Dialog>
</template>
