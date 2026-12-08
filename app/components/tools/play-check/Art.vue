<script setup lang="ts">
/**
 * Small drawings on tinted tiles, drawn for this tool instead of stock icons.
 * One per point of the notice before the first check:
 * - `reference`: a page under a magnifier — something to look at, not a ruling.
 * - `basis`: a bell curve with the player marked out in its tail.
 * - `coverage`: games as bars; only those over the dashed line take part.
 * - `feedback`: a speech bubble with a heart and a sparkle.
 * And on the result:
 * - `editions`: two game cases, an arrow carrying the save from the older one
 *   over to this one (the player also has another edition).
 * One per point of the warning before the games that carry over saves are shown:
 * - `carry`: a few trophies spread out, then a tall burst all at once.
 * - `standsOut`: the three-level verdict scale, marked at the far (rose) end.
 * - `notCheating`: a shield with a tick.
 */
withDefaults(defineProps<{
  kind: 'reference' | 'basis' | 'coverage' | 'feedback' | 'editions' | 'carry' | 'standsOut' | 'notCheating'
  /** Tile size classes; the drawing scales with it (e.g. `size-10 sm:size-12` on phones). */
  size?: string
}>(), { size: 'size-12' })

const TILE: Record<string, string> = {
  reference: 'bg-sky-50 ring-sky-100',
  basis: 'bg-indigo-50 ring-indigo-100',
  coverage: 'bg-amber-50 ring-amber-100',
  feedback: 'bg-emerald-50 ring-emerald-100',
  // Sits on a sky-50 panel, so a white tile.
  editions: 'bg-white ring-sky-200',
  carry: 'bg-amber-50 ring-amber-100',
  standsOut: 'bg-rose-50 ring-rose-100',
  notCheating: 'bg-emerald-50 ring-emerald-100',
}
</script>

<template>
  <span class="grid shrink-0 place-items-center rounded-lg ring-1 ring-inset" :class="[TILE[kind], size]" aria-hidden="true">
    <svg viewBox="0 0 48 48" class="size-full" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <template v-if="kind === 'reference'">
        <path d="M14 8h13.5L35 15.5V36a2.5 2.5 0 0 1-2.5 2.5h-18.5A2.5 2.5 0 0 1 11.5 36V10.5A2.5 2.5 0 0 1 14 8Z" class="fill-white stroke-sky-600" stroke-width="1.75" />
        <path d="M27.5 8v5a2.5 2.5 0 0 0 2.5 2.5h5" class="fill-sky-100 stroke-sky-600" stroke-width="1.75" />
        <path d="M16 20.5h11M16 25.5h7M16 30.5h5" class="stroke-sky-300" stroke-width="1.75" />
        <circle cx="31" cy="30" r="6.25" class="fill-sky-100/90 stroke-sky-600" stroke-width="1.75" />
        <path d="M28.2 28.4a3.2 3.2 0 0 1 2.4-1.9" class="stroke-white" stroke-width="1.5" />
        <path d="m35.6 34.6 4.4 4.4" class="stroke-sky-600" stroke-width="2.5" />
      </template>

      <template v-else-if="kind === 'basis'">
        <path d="M6 36.5C13 36.5 15.5 12 22 12s9 24.5 16 24.5Z" class="fill-indigo-100" />
        <path d="M6 36.5C13 36.5 15.5 12 22 12s9 24.5 16 24.5" class="stroke-indigo-600" stroke-width="1.75" />
        <path d="M5 37.5h38" class="stroke-indigo-200" stroke-width="1.75" />
        <path d="M40.5 34.5v-9.5" class="stroke-indigo-400" stroke-width="1.5" stroke-dasharray="1.5 2.5" />
        <circle cx="40.5" cy="21" r="5" class="fill-indigo-500/15" />
        <circle cx="40.5" cy="21" r="2.75" class="fill-indigo-600" />
      </template>

      <template v-else-if="kind === 'coverage'">
        <rect x="9" y="11" width="6" height="27" rx="1.5" class="fill-amber-500" />
        <rect x="18" y="27" width="6" height="11" rx="1.5" class="fill-amber-200" />
        <rect x="27" y="16" width="6" height="22" rx="1.5" class="fill-amber-500" />
        <rect x="36" y="30" width="6" height="8" rx="1.5" class="fill-amber-200" />
        <path d="M5.5 22h37" class="stroke-amber-600" stroke-width="1.5" stroke-dasharray="2.5 2.5" />
        <path d="M5 38.5h38" class="stroke-amber-300" stroke-width="1.75" />
      </template>

      <template v-else-if="kind === 'editions'">
        <rect x="6" y="13" width="20" height="26" rx="3" class="fill-sky-100 stroke-sky-400" stroke-width="1.75" />
        <path d="M6 18.5h20" class="stroke-sky-400" stroke-width="1.75" />
        <path d="M10 24h9M10 28h6" class="stroke-sky-300" stroke-width="1.75" />
        <rect x="20" y="18" width="21" height="26" rx="3" class="fill-white stroke-sky-600" stroke-width="1.75" />
        <path d="M20 23.5h21" class="stroke-sky-600" stroke-width="1.75" />
        <rect x="23.5" y="27" width="14" height="8.5" rx="1.5" class="fill-sky-200" />
        <path d="M23.5 39.5h8" class="stroke-sky-300" stroke-width="1.75" />
        <path d="M13 10.5C15 4.5 28 3 32.5 13" class="stroke-amber-500" stroke-width="2" />
        <path d="M33.3 9.9 32.5 13l-2.9-1.3" class="stroke-amber-500" stroke-width="2" />
      </template>

      <template v-else-if="kind === 'carry'">
        <!-- Played slowly on the old version, then the save loads and the rest pops at once. -->
        <rect x="6" y="31" width="4" height="7" rx="1.25" class="fill-amber-200" />
        <rect x="13" y="29" width="4" height="9" rx="1.25" class="fill-amber-200" />
        <path d="M21.5 26.5v11.5" class="stroke-amber-300" stroke-width="1.5" stroke-dasharray="1.5 2.5" />
        <rect x="25" y="17" width="4" height="21" rx="1.25" class="fill-amber-500" />
        <rect x="30" y="13" width="4" height="25" rx="1.25" class="fill-amber-500" />
        <rect x="35" y="16" width="4" height="22" rx="1.25" class="fill-amber-500" />
        <rect x="40" y="19" width="4" height="19" rx="1.25" class="fill-amber-400" />
        <path d="m32.5 4-3.5 5.5h3.5L30 14" class="stroke-amber-600" stroke-width="1.75" />
        <path d="M4.5 38.5h40" class="stroke-amber-300" stroke-width="1.75" />
      </template>

      <template v-else-if="kind === 'standsOut'">
        <!-- 正常 / 少见 / 与众不同, with the player at the far end. -->
        <rect x="5" y="30" width="12" height="5" rx="2.5" class="fill-emerald-300" />
        <rect x="18.5" y="30" width="11" height="5" rx="2.5" class="fill-amber-200" />
        <rect x="31" y="30" width="12" height="5" rx="2.5" class="fill-rose-300" />
        <path d="M37 23.5v5" class="stroke-rose-500" stroke-width="1.75" />
        <circle cx="37" cy="17" r="6.5" class="fill-white stroke-rose-500" stroke-width="1.75" />
        <path d="m37 13 1 2.9 2.9 1.1-2.9 1.1-1 2.9-1-2.9-2.9-1.1 2.9-1.1Z" class="fill-rose-500" />
        <path d="M5 40h38" class="stroke-rose-200" stroke-width="1.5" />
      </template>

      <template v-else-if="kind === 'notCheating'">
        <path d="M24 7.5 37 12.5V23c0 8-5.5 13.5-13 17-7.5-3.5-13-9-13-17V12.5Z" class="fill-white stroke-emerald-600" stroke-width="1.75" />
        <path d="M24 12 33 15.5V23c0 5.6-3.6 9.6-9 12.4" class="stroke-emerald-200" stroke-width="1.5" />
        <path d="m18.5 23.5 4 4 7.5-8" class="stroke-emerald-600" stroke-width="2.25" />
      </template>

      <template v-else>
        <path d="M14 10h17.5a6 6 0 0 1 6 6v9a6 6 0 0 1-6 6H21l-6 5v-5h-1a6 6 0 0 1-6-6v-9a6 6 0 0 1 6-6Z" class="fill-white stroke-emerald-600" stroke-width="1.75" />
        <path d="M22.75 26s-5-3.1-5-6.6a2.7 2.7 0 0 1 5-1.4 2.7 2.7 0 0 1 5 1.4c0 3.5-5 6.6-5 6.6Z" class="fill-emerald-500" />
        <path d="m40.5 4 1.1 2.9 2.9 1.1-2.9 1.1-1.1 2.9-1.1-2.9-2.9-1.1 2.9-1.1Z" class="fill-emerald-400" />
        <path d="m42.5 15 .6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6Z" class="fill-emerald-300" />
      </template>
    </svg>
  </span>
</template>
