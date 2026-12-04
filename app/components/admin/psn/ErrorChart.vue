<script setup lang="ts">
import type { AdminPsnErrorChart, AdminPsnErrorKind } from '~/types/admin'

/**
 * PSN errors per time bucket, stacked by kind (the order and colours of
 * PSN_ERROR_KINDS). Hover or focus a column for its numbers; click it (Enter or
 * Space on the keyboard) to narrow the list below to that bucket, again to let go.
 * The numbers are also in the table under the chart, so nothing needs the pointer.
 *
 * Marks follow the data-viz specs: columns at most 24 px wide with a 2 px gap to
 * their neighbours and between stacked segments, a 4 px rounded top, hairline grid.
 * A kind with any records keeps at least 1 px so a rare one is not lost.
 */
const props = defineProps<{
  chart: AdminPsnErrorChart
  /** The bucket the list is narrowed to. */
  selected: number | null
  /** The kind the list is filtered to: other kinds fade. */
  kind: AdminPsnErrorKind | null
  busy?: boolean
}>()
const emit = defineEmits<{ select: [index: number | null] }>()

const PLOT_HEIGHT = 150
const AXIS_WIDTH = 40
const TOP = 8
const X_AXIS = 22
const GAP = 2

const box = ref<HTMLElement | null>(null)
const width = ref(720)
let observer: ResizeObserver | undefined
onMounted(() => {
  if (!box.value) return
  width.value = Math.max(320, Math.floor(box.value.clientWidth))
  observer = new ResizeObserver(([entry]) => {
    if (entry) width.value = Math.max(320, Math.floor(entry.contentRect.width))
  })
  observer.observe(box.value)
})
onBeforeUnmount(() => observer?.disconnect())

const totals = computed(() => props.chart.buckets.map(bucket => Object.values(bucket.counts).reduce((sum, n) => sum + (n ?? 0), 0)))

/** A round ceiling for the y axis: 1, 2, 2.5 or 5 times a power of ten. */
const max = computed(() => {
  const top = Math.max(4, ...totals.value)
  const power = 10 ** Math.floor(Math.log10(top))
  return ([1, 2, 2.5, 5, 10].map(m => m * power).find(step => step >= top) ?? top)
})
const ticks = computed(() => [0, max.value / 2, max.value])

const plotWidth = computed(() => width.value - AXIS_WIDTH)
const slot = computed(() => plotWidth.value / Math.max(1, props.chart.buckets.length))
const barWidth = computed(() => Math.max(2, Math.min(24, slot.value - GAP)))
const baseline = TOP + PLOT_HEIGHT
const y = (value: number) => baseline - (value / max.value) * PLOT_HEIGHT

interface Segment { kind: AdminPsnErrorKind; color: string; x: number; y: number; width: number; height: number; top: boolean }

/** Each column's segments, bottom up, with the surface gap taken out of the lower segment's top. */
const columns = computed(() => props.chart.buckets.map((bucket, index) => {
  const x = AXIS_WIDTH + index * slot.value + (slot.value - barWidth.value) / 2
  const present = PSN_ERROR_KINDS.filter(kind => (bucket.counts[kind.value] ?? 0) > 0)
  const segments: Segment[] = []
  let below = baseline
  let running = 0
  present.forEach((kind, i) => {
    running += bucket.counts[kind.value] ?? 0
    const top = Math.min(y(running), below - 1)
    const last = i === present.length - 1
    // The gap sits on top of every segment but the last; a segment never shrinks below 1 px.
    const visibleTop = last ? top : Math.min(top + GAP, below - 1)
    segments.push({ kind: kind.value, color: kind.color, x, y: visibleTop, width: barWidth.value, height: below - visibleTop, top: last })
    below = top
  })
  return { index, bucket, total: totals.value[index] ?? 0, x, segments }
}))

/** A rectangle with only its top corners rounded: the data end. */
function roundedTop(segment: Segment): string {
  const r = Math.min(4, segment.width / 2, segment.height)
  const { x, y: top, width: w } = segment
  const bottom = top + segment.height
  return `M${x},${bottom}V${top + r}Q${x},${top} ${x + r},${top}H${x + w - r}Q${x + w},${top} ${x + w},${top + r}V${bottom}Z`
}

/** Five or six labels along the bottom, never crowding the right edge. */
const xTicks = computed(() => {
  const count = props.chart.buckets.length
  const every = Math.max(1, Math.ceil(count / 6))
  const ticks: { x: number; label: string; anchor: 'start' | 'middle' }[] = []
  for (let i = 0; i < count - every / 2; i += every) {
    const bucket = props.chart.buckets[i]
    if (!bucket) continue
    ticks.push({ x: AXIS_WIDTH + i * slot.value + (i === 0 ? 0 : slot.value / 2), label: psnErrorTime(bucket.from), anchor: i === 0 ? 'start' : 'middle' })
  }
  return ticks
})

const bucketLabel = (index: number) => {
  const bucket = props.chart.buckets[index]
  if (!bucket) return ''
  const sameDay = new Date(bucket.from).toDateString() === new Date(bucket.to).toDateString()
  return `${psnErrorTime(bucket.from)} – ${psnErrorTime(bucket.to, !sameDay)}`
}

// Hover / focus readout
const hover = ref<number | null>(null)
const readout = computed(() => {
  if (hover.value === null) return null
  const column = columns.value[hover.value]
  if (!column) return null
  const left = column.x + barWidth.value / 2
  return {
    label: bucketLabel(column.index),
    total: column.total,
    rows: PSN_ERROR_KINDS.filter(kind => (column.bucket.counts[kind.value] ?? 0) > 0).reverse().map(kind => ({ ...kind, count: column.bucket.counts[kind.value] ?? 0 })),
    // Keep the box inside the chart: flip to the left of the column past the middle.
    style: left > width.value / 2 ? { right: `${width.value - left + 8}px` } : { left: `${left + 8}px` },
  }
})

function toggle(index: number) {
  emit('select', props.selected === index ? null : index)
}

const faded = (index: number) => props.selected !== null && props.selected !== index
const segmentOpacity = (column: { index: number }, kind: AdminPsnErrorKind) =>
  (faded(column.index) ? 0.35 : 1) * (props.kind !== null && props.kind !== kind ? 0.25 : 1)

/** Buckets with records, newest first, for the table view. */
const tableRows = computed(() => columns.value.filter(column => column.total > 0).reverse())
const tableKinds = computed(() => PSN_ERROR_KINDS.filter(kind => tableRows.value.some(row => (row.bucket.counts[kind.value] ?? 0) > 0)))
</script>

<template>
  <div>
    <div ref="box" class="relative transition-opacity" :class="busy ? 'opacity-55' : ''">
      <svg
        :width="width"
        :height="baseline + X_AXIS"
        class="block select-none"
        role="img"
        :aria-label="`PSN 错误按时段的数量，${chart.buckets.length} 个时段，最多一段 ${Math.max(0, ...totals)} 条`"
      >
        <!-- Grid: hairlines at the half and the top, the baseline a step darker. -->
        <g>
          <template v-for="tick in ticks" :key="tick">
            <line :x1="AXIS_WIDTH" :x2="width" :y1="y(tick)" :y2="y(tick)" :stroke="tick === 0 ? '#c2c2c2' : '#e7e7e7'" stroke-width="1" shape-rendering="crispEdges" />
            <text :x="AXIS_WIDTH - 6" :y="y(tick)" dy="0.32em" text-anchor="end" class="fill-slate-400 text-[10px] tabular-nums">{{ tick.toLocaleString() }}</text>
          </template>
        </g>

        <g v-for="column in columns" :key="column.index">
          <template v-for="segment in column.segments" :key="segment.kind">
            <path v-if="segment.top" :d="roundedTop(segment)" :fill="segment.color" :fill-opacity="segmentOpacity(column, segment.kind)" />
            <rect v-else :x="segment.x" :y="segment.y" :width="segment.width" :height="segment.height" :fill="segment.color" :fill-opacity="segmentOpacity(column, segment.kind)" />
          </template>
        </g>

        <!-- The selected bucket gets a ring; the hovered one a light wash behind it. -->
        <rect
          v-if="hover !== null && columns[hover]"
          :x="AXIS_WIDTH + hover * slot"
          :y="TOP"
          :width="slot"
          :height="PLOT_HEIGHT"
          fill="#0f172a"
          fill-opacity="0.04"
          pointer-events="none"
        />
        <rect
          v-if="selected !== null && columns[selected]"
          :x="AXIS_WIDTH + selected * slot + 0.5"
          :y="TOP + 0.5"
          :width="slot - 1"
          :height="PLOT_HEIGHT - 1"
          fill="none"
          stroke="#0f172a"
          stroke-width="1.5"
          rx="3"
          pointer-events="none"
        />

        <text
          v-for="tick in xTicks"
          :key="tick.x"
          :x="tick.x"
          :y="baseline + 15"
          :text-anchor="tick.anchor"
          class="fill-slate-400 text-[10px] tabular-nums"
        >{{ tick.label }}</text>

        <!-- Hit targets: the whole slot, full height, bigger than any column. -->
        <rect
          v-for="column in columns"
          :key="`hit-${column.index}`"
          :x="AXIS_WIDTH + column.index * slot"
          :y="TOP"
          :width="slot"
          :height="PLOT_HEIGHT"
          fill="transparent"
          class="cursor-pointer outline-none"
          role="button"
          tabindex="0"
          :aria-label="`${bucketLabel(column.index)}，共 ${column.total} 条`"
          :aria-pressed="selected === column.index"
          @pointerenter="hover = column.index"
          @pointerleave="hover = null"
          @focus="hover = column.index"
          @blur="hover = null"
          @click="toggle(column.index)"
          @keydown.enter.prevent="toggle(column.index)"
          @keydown.space.prevent="toggle(column.index)"
        />
      </svg>

      <div
        v-if="readout"
        class="pointer-events-none absolute top-1 z-10 min-w-44 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg"
        :style="readout.style"
      >
        <p class="text-[11px] text-slate-500">{{ readout.label }}</p>
        <p class="mt-0.5 text-sm font-semibold text-slate-900">{{ readout.total.toLocaleString() }} <span class="text-xs font-normal text-slate-500">条</span></p>
        <ul v-if="readout.rows.length" class="mt-1.5 space-y-1">
          <li v-for="row in readout.rows" :key="row.value" class="flex items-center gap-2">
            <span class="h-0.5 w-3 shrink-0 rounded-full" :style="{ background: row.color }" aria-hidden="true" />
            <span class="font-semibold tabular-nums text-slate-900">{{ row.count.toLocaleString() }}</span>
            <span class="text-slate-500">{{ row.label }}</span>
          </li>
        </ul>
      </div>
    </div>

    <details class="mt-2 text-xs">
      <summary class="cursor-pointer select-none text-slate-500 transition hover:text-slate-900">按时段查看数字</summary>
      <div class="mt-2 max-h-72 overflow-auto rounded-md border border-slate-100">
        <p v-if="!tableRows.length" class="px-3 py-4 text-center text-slate-400">这个时段没有记录。</p>
        <table v-else class="w-full text-left text-[11px]">
          <thead class="sticky top-0 bg-slate-50 text-slate-400">
            <tr>
              <th class="px-3 py-1.5 font-medium">时段</th>
              <th v-for="kind in tableKinds" :key="kind.value" class="px-2 py-1.5 text-right font-medium">{{ kind.label }}</th>
              <th class="px-3 py-1.5 text-right font-medium">合计</th>
            </tr>
          </thead>
          <tbody class="tabular-nums">
            <tr v-for="row in tableRows" :key="row.index" class="border-t border-slate-100">
              <td class="whitespace-nowrap px-3 py-1 text-slate-500">{{ bucketLabel(row.index) }}</td>
              <td v-for="kind in tableKinds" :key="kind.value" class="px-2 py-1 text-right text-slate-700">{{ row.bucket.counts[kind.value]?.toLocaleString() ?? '' }}</td>
              <td class="px-3 py-1 text-right font-semibold text-slate-900">{{ row.total.toLocaleString() }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </details>
  </div>
</template>
