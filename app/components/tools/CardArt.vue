<script setup lang="ts">
import { DEFAULT_TIERS } from '~/utils/tierList'

/**
 * The picture at the top of a tool's card on `/tools`, drawn rather than a
 * screenshot so it stays sharp and follows the site's colours. Hovering the
 * card (`group`) nudges it a little.
 */
defineProps<{ tool: string }>()

// Tiles per tier row; the pattern just needs to read as "a ranked list".
const tierTiles = [3, 5, 4, 2, 1]

// A trophy set response: real keys, values drawn as bars (`bar` is a width in px).
const apiLines: { depth: number, key?: string, bar?: number, tone?: string, text?: string }[] = [
  { depth: 0, text: '{' },
  { depth: 1, key: 'trophy_set', text: '{' },
  { depth: 2, key: 'id', bar: 22, tone: 'bg-amber-300/70' },
  { depth: 2, key: 'name', bar: 64, tone: 'bg-emerald-300/60' },
  { depth: 2, key: 'platform', bar: 30, tone: 'bg-emerald-300/60' },
  { depth: 1, text: '},' },
  { depth: 1, key: 'groups', text: '[ … ]' },
]

// A trophy timeline (left = first trophy, % across) with one burst that breaks
// the usual spacing, ending in the platinum.
const timelineDots: { at: number, tone: string }[] = [
  ...[4, 13, 22, 31, 40, 49].map(at => ({ at, tone: 'bg-slate-300' })),
  ...[58, 60.5, 63].map(at => ({ at, tone: 'bg-rose-400' })),
  ...[74, 84].map(at => ({ at, tone: 'bg-slate-300' })),
  { at: 95, tone: 'bg-cyan-400' },
]
// Deductions per dimension (position, order, time), as bar widths in px.
const dimensionBars = [22, 14, 46]
</script>

<template>
  <div class="relative overflow-hidden bg-slate-50" aria-hidden="true">
    <div v-if="tool === 'tierlist'" class="absolute inset-x-6 top-5 overflow-hidden rounded-md border border-slate-200 bg-white shadow-sm transition-transform duration-500 ease-out group-hover:-translate-y-1 motion-reduce:transition-none">
      <div v-for="(count, row) in tierTiles" :key="row" class="flex border-t border-slate-100 first:border-t-0">
        <div class="grid h-7 w-8 shrink-0 place-items-center text-[11px] font-bold text-slate-900/80" :style="{ backgroundColor: DEFAULT_TIERS[row]!.color }">
          {{ DEFAULT_TIERS[row]!.label }}
        </div>
        <div class="flex gap-1 px-1 py-1">
          <span
            v-for="tile in count"
            :key="tile"
            class="h-5 w-4 rounded-[3px]"
            :class="(row + tile) % 3 === 0 ? 'bg-slate-300' : 'bg-slate-200'"
          />
        </div>
      </div>
    </div>

    <div v-else-if="tool === 'playCheck'" class="absolute inset-x-6 top-5 rounded-md border border-slate-200 bg-white px-3 py-2.5 shadow-sm transition-transform duration-500 ease-out group-hover:-translate-y-1 motion-reduce:transition-none">
      <div class="flex items-center gap-2">
        <span class="h-4 w-14 rounded-full bg-amber-50 ring-1 ring-amber-200" />
        <span class="ml-auto text-[11px] font-bold tabular-nums text-amber-600">48</span>
        <span class="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100"><span class="block h-full w-[48%] rounded-full bg-amber-500" /></span>
      </div>
      <div class="relative mt-3 h-5">
        <div class="absolute inset-x-0 top-1/2 h-px bg-slate-200" />
        <span
          v-for="(dot, index) in timelineDots"
          :key="index"
          class="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white"
          :class="dot.tone"
          :style="{ left: `${dot.at}%` }"
        />
      </div>
      <div class="mt-2.5 space-y-1.5">
        <div v-for="(width, index) in dimensionBars" :key="index" class="flex items-center gap-2">
          <span class="h-1.5 w-8 rounded-full bg-slate-200" />
          <span class="h-1.5 rounded-full bg-slate-600" :style="{ width: `${width}px` }" />
        </div>
      </div>
    </div>

    <div v-else-if="tool === 'api'" class="absolute inset-x-6 top-5 overflow-hidden rounded-md border border-slate-800 bg-slate-900 font-mono text-[10px] leading-4 shadow-sm transition-transform duration-500 ease-out group-hover:-translate-y-1 motion-reduce:transition-none">
      <div class="flex items-center gap-2 border-b border-white/10 px-2.5 py-1.5">
        <span class="rounded-[3px] bg-emerald-400/15 px-1 font-semibold text-emerald-300">GET</span>
        <span class="truncate text-slate-300">/trophies/5059</span>
      </div>
      <div class="px-2.5 py-1.5">
        <div v-for="(line, index) in apiLines" :key="index" class="flex h-4 items-center gap-1 whitespace-nowrap" :style="{ paddingLeft: `${line.depth * 12}px` }">
          <span v-if="line.key" class="text-sky-300">"{{ line.key }}":</span>
          <span v-if="line.bar" class="h-1.5 rounded-full" :class="line.tone" :style="{ width: `${line.bar}px` }" />
          <span v-if="line.text" class="text-slate-500">{{ line.text }}</span>
        </div>
      </div>
    </div>
  </div>
</template>
