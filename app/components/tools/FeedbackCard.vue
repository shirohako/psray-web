<script setup lang="ts">
import { ArrowRight, MessageSquarePlus } from 'lucide'

/**
 * The feedback card at the bottom of a tool page (tier list, play check, save
 * transfer): a drawing (a checklist note, a pencil and a bug sticker), a
 * question about that tool and a line on what helps, then a button that opens
 * the site's feedback form and a link to all feedback. The form records the
 * page it was opened on, so staff can tell which tool a report is about.
 */
const props = defineProps<{ tool: 'tierlist' | 'playCheck' | 'saveTransfer' }>()

const feedback = useFeedbackComposer()
const headingId = useId()
const shadowId = useId()

// The dot grid behind the drawing, kept to an ellipse so its edges fade out.
const DOTS = Array.from({ length: 10 * 13 }, (_, i) => [i % 13, Math.floor(i / 13)] as const)
  .filter(([column, row]) => ((column - 6) / 6.5) ** 2 + ((row - 4.5) / 5) ** 2 <= 1)
  .map(([column, row]) => [10 + column * 8, 10 + row * 8] as const)

/** A four-point sparkle centred on (x, y). */
function sparkle(x: number, y: number, r: number) {
  const a = r * 0.2
  const b = r * 0.8
  return `M${x} ${y - r}q${a} ${b} ${r} ${r}q${-b} ${a} ${-r} ${r}q${-a} ${-b} ${-r} ${-r}q${b} ${-a} ${r} ${-r}z`
}
const SPARKLES = [
  { d: sparkle(110, 18, 4), tone: 'fill-cyan-400' },
  { d: sparkle(10, 70, 3), tone: 'fill-amber-400' },
]
</script>

<template>
  <section
    class="flex flex-wrap items-center gap-x-5 gap-y-3.5 rounded-lg border border-slate-200 bg-linear-to-r from-sky-50 to-white to-45% px-5 py-4 shadow-sm"
    :aria-labelledby="headingId"
  >
    <svg viewBox="0 0 120 88" class="h-22 w-30 shrink-0" aria-hidden="true">
      <defs>
        <filter :id="shadowId" x="-25%" y="-25%" width="150%" height="170%">
          <feDropShadow dx="0" dy="1.5" stdDeviation="1.6" flood-color="currentColor" flood-opacity=".13" class="text-slate-900" />
        </filter>
      </defs>
      <g class="fill-slate-300">
        <circle v-for="([cx, cy], index) in DOTS" :key="index" :cx="cx" :cy="cy" r=".9" />
      </g>

      <!-- The note: a checklist with the first item ticked, taped on. -->
      <g transform="rotate(-5 46 46)">
        <rect x="18" y="10" width="58" height="70" rx="6" class="fill-white stroke-slate-200" :filter="`url(#${shadowId})`" />
        <rect x="38" y="5" width="18" height="9" rx="1.5" class="fill-cyan-200" opacity=".85" />
        <rect x="26" y="22" width="9" height="9" rx="2.5" class="fill-cyan-400" />
        <path d="M28.3 26.6l1.8 1.8 3.2-3.4" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" class="stroke-white" />
        <rect x="40" y="24.5" width="28" height="4" rx="2" class="fill-slate-300" />
        <rect x="26" y="38" width="9" height="9" rx="2.5" fill="none" stroke-width="1.5" class="stroke-slate-300" />
        <rect x="40" y="40.5" width="22" height="4" rx="2" class="fill-slate-200" />
        <rect x="26" y="54" width="9" height="9" rx="2.5" fill="none" stroke-width="1.5" class="stroke-slate-300" />
        <rect x="40" y="56.5" width="26" height="4" rx="2" class="fill-slate-200" />
        <path d="M40 70h18" stroke-width="3" stroke-linecap="round" stroke-dasharray="0 6" class="stroke-slate-200" />
      </g>

      <!-- The pencil, leaning on the note. -->
      <g transform="rotate(38 88 40)">
        <rect x="82" y="8" width="12" height="52" rx="2" class="fill-amber-400" />
        <rect x="82" y="8" width="4" height="52" class="fill-amber-300" />
        <rect x="82" y="4" width="12" height="7" rx="2" class="fill-rose-400" />
        <rect x="82" y="10" width="12" height="3" class="fill-slate-300" />
        <path d="M82 60h12l-6 12z" class="fill-amber-200" />
        <path d="M86 68h4l-2 4z" class="fill-slate-700" />
      </g>

      <!-- The bug sticker. -->
      <circle cx="98" cy="66" r="13" class="fill-white stroke-slate-200" :filter="`url(#${shadowId})`" />
      <g fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" class="stroke-slate-900">
        <path d="M94.5 60.5l1.5 1.5M101.5 60.5L100 62" />
        <path d="M95.5 64.5v-.8a2.5 2.5 0 0 1 5 0v.8" />
        <path d="M98 74a5 5 0 0 1-5-5v-2.5a3 3 0 0 1 3-3h4a3 3 0 0 1 3 3V69a5 5 0 0 1-5 5z" class="fill-rose-200" />
        <path d="M98 74v-7" />
        <path d="M93 67.5h-3M106 67.5h-3M93.3 71.5l-2.3 1.5M102.7 71.5l2.3 1.5" />
      </g>

      <path v-for="(spark, index) in SPARKLES" :key="index" :d="spark.d" :class="spark.tone" />
    </svg>

    <div class="min-w-56 flex-1">
      <h2 :id="headingId" class="text-[15px] font-semibold text-slate-900">{{ $t(`tools.feedback.${props.tool}.title`) }}</h2>
      <p class="mt-1 text-[13px] leading-5 text-slate-600">{{ $t(`tools.feedback.${props.tool}.description`) }}</p>
    </div>

    <div class="flex flex-col items-end gap-1.5">
      <button
        type="button"
        class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-900 px-3.5 py-2 text-[13px] font-semibold text-white shadow-sm shadow-slate-900/20 transition hover:bg-slate-700"
        @click="feedback.show()"
      >
        <LucideIcon :icon="MessageSquarePlus" class="size-4" />
        {{ $t('feedback.form.title') }}
      </button>
      <AppLink to="/feedback" class="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 transition hover:text-sky-900">
        {{ $t('feedback.form.viewAll') }}
        <LucideIcon :icon="ArrowRight" class="size-3" />
      </AppLink>
    </div>
  </section>
</template>
