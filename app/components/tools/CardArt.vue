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
  ...[58, 60.5, 63].map(at => ({ at, tone: 'bg-rose-300' })),
  ...[74, 84].map(at => ({ at, tone: 'bg-slate-300' })),
  { at: 95, tone: 'bg-cyan-400' },
]
// Deductions per dimension (position, order, time), as bar widths in px.
const dimensionBars = [22, 14, 46]

// Save transfer: rows of the PS5 trophy list that tick in turn (`title`/`detail`
// are bar widths). `tone` is the colour a row's trophy turns when it unlocks.
const transferRows = [
  { tone: 'var(--color-orange-400)', title: 84, detail: 120 },
  { tone: 'var(--color-slate-400)', title: 66, detail: 96 },
  { tone: 'var(--color-amber-400)', title: 96, detail: 70 },
]
// The trophy toasts, back to front: the front one is the platinum.
const transferToasts = [
  { x: 168, y: 0, width: 104, tone: 'fill-slate-700', opacity: 0.45 },
  { x: 160, y: 4, width: 120, tone: 'fill-slate-800', opacity: 0.75 },
]
// Sparkles around the platinum toast as it lands: centre, size, colour.
const transferSparks = [
  { x: 154, y: 10, size: 7, tone: 'text-cyan-300' },
  { x: 179, y: 6, size: 5, tone: 'text-cyan-100' },
  { x: 296, y: 12, size: 6, tone: 'text-amber-300' },
]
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

    <svg v-else-if="tool === 'saveTransfer'" viewBox="0 0 352 160" class="absolute inset-0 size-full">
      <!--
        A PS4 save goes over into a PS5 trophy list that fills by itself: the ring
        runs to 100%, the rows tick in turn and a stack of trophy toasts drops in,
        platinum in front. It loops on its own (see the style block); with reduced
        motion it rests on the finished list. Drawn for a 352×160 card and centred
        at other widths; the edges fade into the card's background.
      -->
      <defs>
        <symbol id="st-art-cup" viewBox="0 0 16 16">
          <path fill="currentColor" d="M4.6 2.2h6.8v3.6a3.4 3.4 0 0 1-6.8 0z" />
          <path fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" d="M4.6 3.4H3v1a2.3 2.3 0 0 0 2.1 2.3M11.4 3.4H13v1a2.3 2.3 0 0 1-2.1 2.3" />
          <path fill="currentColor" d="M7.1 9.1h1.8v2.1H7.1z" />
          <rect fill="currentColor" x="4.9" y="11.2" width="6.2" height="2.4" rx=".6" />
        </symbol>
        <symbol id="st-art-save" viewBox="0 0 16 16">
          <path fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" d="M2.5 3.5a1 1 0 0 1 1-1h7.6l2.4 2.4v7.6a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1z" />
          <path fill="currentColor" opacity=".35" d="M5 2.5h5v3.2a.5.5 0 0 1-.5.5h-4a.5.5 0 0 1-.5-.5z" />
          <rect fill="currentColor" x="4.6" y="8.6" width="6.8" height="4.9" rx=".6" />
        </symbol>
        <symbol id="st-art-spark" viewBox="-5 -5 10 10">
          <path fill="currentColor" d="M0-5Q.7-.7 5 0Q.7.7 0 5Q-.7.7-5 0Q-.7-.7 0-5z" />
        </symbol>
        <linearGradient id="st-art-platinum" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="currentColor" class="text-cyan-100" />
          <stop offset=".45" stop-color="currentColor" class="text-cyan-400" />
          <stop offset="1" stop-color="currentColor" class="text-cyan-700" />
        </linearGradient>
        <linearGradient id="st-art-cover" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="currentColor" class="text-slate-200" />
          <stop offset="1" stop-color="currentColor" class="text-slate-300" />
        </linearGradient>
        <radialGradient id="st-art-glow">
          <stop offset="0" stop-color="currentColor" stop-opacity=".5" class="text-cyan-300" />
          <stop offset="1" stop-color="currentColor" stop-opacity="0" class="text-cyan-300" />
        </radialGradient>
        <radialGradient id="st-art-fade" cx=".5" cy=".5" r=".6">
          <stop offset=".3" stop-color="#fff" />
          <stop offset="1" stop-color="#fff" stop-opacity="0" />
        </radialGradient>
        <mask id="st-art-dot-mask">
          <rect width="352" height="160" fill="url(#st-art-fade)" />
        </mask>
        <pattern id="st-art-dots" width="12" height="12" patternUnits="userSpaceOnUse">
          <circle cx="1.5" cy="1.5" r=".9" class="fill-slate-300" />
        </pattern>
        <filter id="st-art-shadow" x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="1.5" stdDeviation="2" flood-color="currentColor" flood-opacity=".09" class="text-slate-900" />
        </filter>
      </defs>

      <rect width="352" height="160" fill="url(#st-art-dots)" mask="url(#st-art-dot-mask)" />
      <circle cx="236" cy="96" r="110" fill="url(#st-art-glow)" class="st-glow" />

      <g class="transition-transform duration-500 ease-out group-hover:-translate-y-1 motion-reduce:transition-none">
        <!-- The PS4 save, and the chevrons it travels along. -->
        <rect x="20" y="50" width="68" height="68" rx="9" class="fill-white stroke-slate-200" filter="url(#st-art-shadow)" />
        <circle cx="54" cy="76" r="16" class="fill-slate-100" />
        <circle cx="54" cy="76" r="16" fill="none" stroke-width="1.5" class="st-ping stroke-cyan-300" />
        <use href="#st-art-save" x="44" y="66" width="20" height="20" class="text-slate-600" />
        <rect x="43" y="98" width="22" height="10" rx="2.5" class="fill-slate-900" />
        <text x="54" y="105.3" font-size="6.5" font-weight="700" text-anchor="middle" class="fill-white">PS4</text>
        <path
          v-for="index in 3"
          :key="index"
          :d="`M${87 + index * 6} 80l4 4-4 4`"
          fill="none"
          stroke-width="1.6"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="st-chevron"
          :style="{ animationDelay: `${(index - 1) * 120}ms` }"
        />

        <!-- The PS5 trophy list: header with cover, title and progress ring, then the rows. -->
        <rect x="112" y="26" width="218" height="124" rx="10" class="fill-white stroke-slate-200" filter="url(#st-art-shadow)" />
        <rect x="122" y="36" width="28" height="28" rx="5" fill="url(#st-art-cover)" />
        <path d="M123 63l7.4-14.4 5 7.6 4.2-5.6 9.4 12.4z" class="fill-white" opacity=".55" />
        <circle cx="143.8" cy="43.8" r="2.8" class="fill-white" opacity=".75" />
        <rect x="158" y="39" width="72" height="5" rx="2.5" class="fill-slate-300" />
        <rect x="158" y="49" width="46" height="3.5" rx="1.75" class="fill-slate-200" />
        <rect x="158" y="55" width="22" height="10" rx="2.5" class="fill-slate-900" />
        <text x="169" y="62.3" font-size="6.5" font-weight="700" text-anchor="middle" class="fill-white">PS5</text>
        <circle cx="308" cy="50" r="11" fill="none" stroke-width="3.5" class="stroke-slate-100" />
        <circle cx="308" cy="50" r="11" fill="none" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="69.12" transform="rotate(-90 308 50)" class="st-ring stroke-cyan-400" />
        <text x="308" y="52.6" font-size="7" font-weight="700" text-anchor="middle" class="st-percent-start fill-slate-400">0%</text>
        <text x="308" y="52.2" font-size="6" font-weight="700" text-anchor="middle" class="st-percent-end fill-cyan-700">100%</text>
        <line x1="122" y1="72" x2="320" y2="72" class="stroke-slate-100" />
        <g v-for="(row, index) in transferRows" :key="index" :style="{ '--st-tone': row.tone, '--st-delay': `${index * 350}ms` }">
          <rect x="122" :y="80 + index * 21" width="16" height="16" rx="3.5" class="fill-slate-50 stroke-slate-100" />
          <use href="#st-art-cup" x="124.5" :y="82.5 + index * 21" width="11" height="11" class="st-trophy" />
          <rect x="146" :y="83 + index * 21" :width="row.title" height="4" rx="2" class="fill-slate-300" />
          <rect x="146" :y="90 + index * 21" :width="row.detail" height="3" rx="1.5" class="fill-slate-100" />
          <circle cx="314" :cy="88 + index * 21" r="6" fill="none" stroke-width="1.2" stroke-dasharray="2 2" class="stroke-slate-200" />
          <circle cx="314" :cy="88 + index * 21" r="6" class="st-check fill-cyan-400" />
          <path :d="`M311.2 ${88.2 + index * 21}l1.9 1.9 3.6-3.8`" fill="none" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="st-tick stroke-white" />
        </g>

        <!-- The trophy toasts, dropping in once the list is full. -->
        <g v-for="(toast, index) in transferToasts" :key="index" class="st-toast" :style="{ animationDelay: `${index * 100}ms` }">
          <rect :x="toast.x" :y="toast.y" :width="toast.width" height="26" rx="8" :class="toast.tone" :opacity="toast.opacity" />
        </g>
        <g class="st-toast" :style="{ animationDelay: `${transferToasts.length * 100}ms` }" filter="url(#st-art-shadow)">
          <rect x="152" y="8" width="136" height="26" rx="8" class="fill-slate-900" />
          <circle cx="166" cy="21" r="8" fill="url(#st-art-platinum)" />
          <use href="#st-art-cup" x="160.5" y="15.5" width="11" height="11" class="text-white" />
          <rect x="180" y="15" width="64" height="4" rx="2" class="fill-slate-100" opacity=".9" />
          <rect x="180" y="22" width="40" height="3" rx="1.5" class="fill-slate-500" />
          <circle cx="276" cy="21" r="2.5" class="fill-cyan-400" />
        </g>
        <use
          v-for="(spark, index) in transferSparks"
          :key="index"
          href="#st-art-spark"
          :x="spark.x - spark.size / 2"
          :y="spark.y - spark.size / 2"
          :width="spark.size"
          :height="spark.size"
          class="st-spark"
          :class="spark.tone"
          :style="{ animationDelay: `${index * 150}ms` }"
        />
      </g>
    </svg>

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

<style scoped>
/*
 * Save transfer art. The base styles are the finished list (ring full, rows
 * ticked, toasts in), which is what reduced motion shows. Otherwise one 7 s
 * loop plays: ~0.3–1.5 s the chevrons carry the save over, ~0.9–2.3 s the ring
 * fills while the rows tick in turn, ~2.3 s the toasts drop in, ~5.3 s they
 * lift away and the list empties again. Elements of one kind share keyframes
 * and stagger with `animation-delay` (rows through `--st-delay`).
 */
.st-ring {
  stroke-dashoffset: 0;
}
.st-percent-start,
.st-ping,
.st-spark {
  opacity: 0;
}
.st-chevron {
  stroke: var(--color-slate-300);
}
.st-trophy {
  color: var(--st-tone);
}
.st-tick {
  stroke-dasharray: 9;
}
.st-glow {
  opacity: 0.9;
}
.st-ping,
.st-trophy,
.st-check,
.st-spark {
  transform-box: fill-box;
  transform-origin: center;
}

@media (prefers-reduced-motion: no-preference) {
  .st-glow { animation: st-glow 7s infinite both; }
  .st-ping { animation: st-ping 7s ease-out infinite both; }
  .st-chevron { animation: st-chevron 7s linear infinite both; }
  .st-ring { animation: st-ring 7s infinite both; }
  .st-percent-start { animation: st-percent-start 7s infinite both; }
  .st-percent-end { animation: st-percent-end 7s infinite both; }
  .st-trophy,
  .st-check,
  .st-tick {
    animation-duration: 7s;
    animation-iteration-count: infinite;
    animation-fill-mode: both;
    animation-delay: var(--st-delay, 0s);
  }
  .st-trophy { animation-name: st-trophy; }
  .st-check { animation-name: st-check; }
  .st-tick { animation-name: st-tick; }
  .st-toast { animation: st-toast 7s infinite both; }
  .st-spark { animation: st-spark 7s infinite both; }
}

@keyframes st-glow {
  0%, 25% { opacity: 0.3; }
  36%, 78% { opacity: 0.9; }
  90%, 100% { opacity: 0.3; }
}
@keyframes st-ping {
  0%, 2% { opacity: 0; transform: scale(1); }
  4% { opacity: 0.9; }
  16%, 100% { opacity: 0; transform: scale(1.7); }
}
@keyframes st-chevron {
  0%, 4%, 11%, 18%, 100% { stroke: var(--color-slate-300); }
  7%, 14% { stroke: var(--color-cyan-400); }
}
@keyframes st-ring {
  0%, 13% { stroke-dashoffset: 69.12; opacity: 0; }
  13.1% { stroke-dashoffset: 69.12; opacity: 1; animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1); }
  33%, 84% { stroke-dashoffset: 0; opacity: 1; }
  90% { stroke-dashoffset: 0; opacity: 0; }
  100% { stroke-dashoffset: 69.12; opacity: 0; }
}
@keyframes st-percent-start {
  0%, 30%, 96%, 100% { opacity: 1; }
  33%, 90% { opacity: 0; }
}
@keyframes st-percent-end {
  0%, 30%, 90%, 100% { opacity: 0; }
  33%, 84% { opacity: 1; }
}
@keyframes st-trophy {
  0%, 15% { color: var(--color-slate-300); transform: scale(1); }
  17.5% { color: var(--st-tone); transform: scale(1.4); }
  21% { transform: scale(1); }
  80% { color: var(--st-tone); }
  86%, 100% { color: var(--color-slate-300); }
}
@keyframes st-check {
  0%, 15.5% { opacity: 0; transform: scale(0.3); animation-timing-function: cubic-bezier(0.34, 1.56, 0.64, 1); }
  18.5%, 80% { opacity: 1; transform: scale(1); }
  86%, 100% { opacity: 0; transform: scale(1); }
}
@keyframes st-tick {
  0%, 17% { stroke-dashoffset: 9; opacity: 0; }
  17.1% { stroke-dashoffset: 9; opacity: 1; }
  20%, 80% { stroke-dashoffset: 0; opacity: 1; }
  86%, 100% { stroke-dashoffset: 0; opacity: 0; }
}
@keyframes st-toast {
  0%, 33% { opacity: 0; transform: translateY(-16px); animation-timing-function: cubic-bezier(0.34, 1.56, 0.64, 1); }
  40%, 76% { opacity: 1; transform: none; }
  82%, 100% { opacity: 0; transform: translateY(-12px); }
}
@keyframes st-spark {
  0%, 38% { opacity: 0; transform: scale(0.3); }
  43% { opacity: 1; transform: scale(1); }
  50%, 100% { opacity: 0; transform: scale(0.3); }
}
</style>
