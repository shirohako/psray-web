<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import { Check, ImageUp, Loader2, Lock, RotateCcw, X } from 'lucide'
import { useMediaApi } from '~/services/media'
import { ApiError } from '~/utils/ApiError'

/**
 * Screenshots for a feedback, a follow-up or a staff reply: a drop zone and
 * one row per picture. Each picture goes up as soon as it is picked, dropped
 * or pasted (`POST /media`, purpose `feedback`), one at a time, scaled down in
 * the browser first when it is over the API's limits; the form then sends the
 * ids of the ones that are done ({@link feedbackUploadIds}).
 *
 * The form around it forwards its own paste and drop events (`onPaste`,
 * `onDragOver`, `onDrop`), so a screenshot pasted into the text box or dropped
 * anywhere on the form is picked up too, and waits for `whenIdle()` before
 * sending. Guests can't attach screenshots: `locked` shows why instead.
 */
const uploads = defineModel<FeedbackUpload[]>({ required: true })
const props = defineProps<{
  disabled?: boolean
  /** Guests can't attach screenshots: show that, with a sign-in link, instead of the drop zone. */
  locked?: boolean
  loginTo?: RouteLocationRaw
  /** No heading or hint: for the reply boxes. */
  compact?: boolean
  /** A message about the screenshots as a whole (the API's, or "some didn't upload"). */
  message?: string
}>()
const emit = defineEmits<{ login: [] }>()

const { t } = useI18n()
const media = useMediaApi()
const errorText = useApiErrorText()

const input = ref<HTMLInputElement | null>(null)
const dropActive = ref(false)
const notice = ref('')
const full = computed(() => uploads.value.length >= FEEDBACK_MAX_IMAGES)
const busy = computed(() => feedbackUploadsBusy(uploads.value))

// ── Adding ───────────────────────────────────────────────────────────────────

function add(files: File[]) {
  if (props.disabled || props.locked || !files.length) return
  const room = Math.max(0, FEEDBACK_MAX_IMAGES - uploads.value.length)
  const taken = files.slice(0, room)
  notice.value = files.length > taken.length
    ? t('feedback.form.upload.tooMany', { count: FEEDBACK_MAX_IMAGES, extra: files.length - taken.length })
    : ''
  if (!taken.length) return
  uploads.value = [...uploads.value, ...taken.map(file => ({
    key: nextFeedbackUploadKey(),
    name: file.name || 'screenshot',
    size: file.size,
    preview: URL.createObjectURL(file),
    status: 'waiting' as const,
    progress: 0,
    error: null,
    id: null,
    url: null,
    file,
  }))]
  // The new rows come back through the parent's v-model on the next render; start then.
  nextTick(run)
}

function filesOf(list: FileList | null | undefined): File[] {
  return [...(list ?? [])]
}

function onPick(event: Event) {
  const target = event.target as HTMLInputElement
  add(filesOf(target.files))
  target.value = ''
}

function onZoneDrop(event: DragEvent) {
  dropActive.value = false
  add(filesOf(event.dataTransfer?.files))
}

/** Paste on the form: pictures on the clipboard are added; text still pastes as usual. */
function onPaste(event: ClipboardEvent) {
  const files = filesOf(event.clipboardData?.files).filter(file => file.type.startsWith('image/'))
  if (!files.length || props.locked || props.disabled) return
  if (!event.clipboardData?.types.includes('text/plain')) event.preventDefault()
  add(files)
}

const carriesFiles = (event: DragEvent) => !!event.dataTransfer?.types.includes('Files')

/** Drag over the form: accept files (so dropping one doesn't open it in the tab); text drags are left alone. */
function onDragOver(event: DragEvent) {
  if (carriesFiles(event)) event.preventDefault()
}

function onDrop(event: DragEvent) {
  if (!carriesFiles(event)) return
  event.preventDefault()
  add(filesOf(event.dataTransfer?.files))
}

// ── Uploading ────────────────────────────────────────────────────────────────

let running = false
const controllers = new Map<number, AbortController>()
const present = (key: number) => uploads.value.some(upload => upload.key === key)

async function run() {
  if (running) return
  running = true
  try {
    let next: FeedbackUpload | undefined
    while ((next = uploads.value.find(upload => upload.status === 'waiting'))) await uploadOne(next)
  }
  finally {
    running = false
  }
}

async function uploadOne(upload: FeedbackUpload) {
  if (!upload.file) {
    upload.status = 'failed'
    return
  }
  Object.assign(upload, { status: 'preparing', error: null, progress: 0 })
  let blob: Blob
  try {
    blob = await prepareImageUpload(upload.file, FEEDBACK_IMAGE_RULE, FEEDBACK_IMAGE_SOURCE_MAX_BYTES)
  }
  catch (error) {
    Object.assign(upload, {
      status: 'failed',
      error: t(`feedback.form.upload.errors.${error instanceof ImageFileError ? error.reason : 'notImage'}`),
    })
    return
  }
  if (!present(upload.key)) return

  const controller = new AbortController()
  controllers.set(upload.key, controller)
  upload.status = 'uploading'
  try {
    const image = await media.upload(blob, 'feedback', {
      filename: uploadFileName(upload.name, blob.type, 'feedback'),
      onProgress: (fraction) => { upload.progress = fraction },
      onSent: () => { upload.status = 'processing' },
      signal: controller.signal,
    })
    Object.assign(upload, { status: 'done', progress: 1, id: image.id, url: image.url })
  }
  catch (error) {
    // Removed while it was going up: nothing to report.
    if (error instanceof DOMException && error.name === 'AbortError') return
    const field = error instanceof ApiError && error.isValidation ? Object.values(error.fieldErrors())[0] : undefined
    Object.assign(upload, { status: 'failed', error: field ?? errorText(error) ?? t('feedback.form.upload.failed') })
  }
  finally {
    controllers.delete(upload.key)
  }
}

function retry(upload: FeedbackUpload) {
  if (!upload.file) return
  Object.assign(upload, { status: 'waiting', error: null, progress: 0 })
  run()
}

function remove(upload: FeedbackUpload) {
  controllers.get(upload.key)?.abort()
  uploads.value = uploads.value.filter(entry => entry.key !== upload.key)
  notice.value = ''
}

/** Resolves once nothing is on its way up any more. */
function whenIdle(): Promise<void> {
  if (!busy.value) return Promise.resolve()
  return new Promise((resolve) => {
    const stop = watch(busy, (value) => {
      if (value) return
      stop()
      resolve()
    })
  })
}

// Object URLs of local previews, freed when their row goes (removed, or the form reset).
const objectUrls = new Map<number, string>()
watch(uploads, (list) => {
  const keys = new Set(list.map(upload => upload.key))
  for (const upload of list) {
    if (upload.preview.startsWith('blob:')) objectUrls.set(upload.key, upload.preview)
  }
  for (const [key, url] of objectUrls) {
    if (keys.has(key)) continue
    URL.revokeObjectURL(url)
    objectUrls.delete(key)
  }
}, { immediate: true })

onBeforeUnmount(() => {
  for (const controller of controllers.values()) controller.abort()
  for (const url of objectUrls.values()) URL.revokeObjectURL(url)
})

defineExpose({ whenIdle, onPaste, onDragOver, onDrop })

function statusText(upload: FeedbackUpload): string {
  if (upload.status === 'uploading') return `${Math.round(upload.progress * 100)}%`
  return t(`feedback.form.upload.status.${upload.status}`)
}
</script>

<template>
  <div>
    <p v-if="!compact" class="mb-1.5 text-xs font-semibold text-slate-600">{{ $t('feedback.form.images') }}</p>

    <div
      v-if="locked"
      class="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 rounded-lg border-[1.5px] border-dashed border-slate-200 bg-slate-50 px-4 py-3.5 text-center text-xs text-slate-400"
    >
      <LucideIcon :icon="Lock" class="size-3.5" />
      {{ $t('feedback.form.upload.locked') }}
      <AppLink v-if="loginTo" :to="loginTo" class="font-semibold text-slate-600 underline underline-offset-2 hover:text-slate-900" @click="emit('login')">
        {{ $t('feedback.form.login') }}
      </AppLink>
    </div>

    <template v-else>
      <button
        type="button"
        class="flex w-full flex-wrap items-center justify-center gap-x-2.5 gap-y-1 rounded-lg border-[1.5px] border-dashed px-4 text-center transition disabled:cursor-not-allowed disabled:opacity-60"
        :class="[compact ? 'py-2.5' : 'py-3.5', dropActive ? 'border-slate-500 bg-slate-100' : 'border-slate-300 bg-slate-50 hover:border-slate-400 hover:bg-slate-100/70']"
        :disabled="disabled || full"
        @click="input?.click()"
        @dragenter.prevent="dropActive = true"
        @dragover.prevent="dropActive = true"
        @dragleave.prevent="dropActive = false"
        @drop.prevent.stop="onZoneDrop"
      >
        <span class="grid size-7 place-items-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-sm transition" :class="{ 'scale-110': dropActive }">
          <LucideIcon :icon="ImageUp" class="size-3.5" />
        </span>
        <span class="text-[13px] font-semibold text-slate-800">{{ $t(full ? 'feedback.form.upload.full' : 'feedback.form.upload.drop') }}</span>
        <span class="text-[11px] tabular-nums text-slate-400">{{ uploads.length }} / {{ FEEDBACK_MAX_IMAGES }}</span>
      </button>
      <input ref="input" type="file" accept="image/*" multiple class="hidden" @change="onPick">

      <ul v-if="uploads.length" class="mt-1.5">
        <li v-for="upload in uploads" :key="upload.key" class="flex items-center gap-2.5 border-t border-slate-100 py-1.5 first:border-t-0">
          <img
            :src="upload.preview"
            alt=""
            class="h-8 w-11 shrink-0 rounded-[5px] border border-slate-200 bg-slate-50 object-cover"
            :class="{ 'opacity-40': upload.status === 'failed' }"
          >
          <div class="min-w-0 flex-1">
            <div class="flex items-center justify-between gap-2">
              <span class="min-w-0 truncate text-xs text-slate-700">
                {{ upload.name }}<span class="text-slate-400"> · {{ formatFileSize(upload.size) }}</span>
              </span>
              <span
                class="inline-flex shrink-0 items-center gap-1 text-[11px] tabular-nums"
                :class="upload.status === 'done' ? 'font-semibold text-emerald-600' : upload.status === 'failed' ? 'font-semibold text-rose-600' : 'text-slate-500'"
              >
                <LucideIcon v-if="upload.status === 'done'" :icon="Check" class="size-3" />
                <LucideIcon v-else-if="upload.status === 'preparing' || upload.status === 'processing'" :icon="Loader2" class="size-3 animate-spin" />
                {{ statusText(upload) }}
              </span>
            </div>
            <span v-if="upload.status === 'uploading'" class="mt-1 block h-[3px] overflow-hidden rounded-full bg-slate-100">
              <span class="block h-full rounded-full bg-slate-900 transition-[width] duration-200" :style="{ width: `${Math.round(upload.progress * 100)}%` }" />
            </span>
            <span v-else-if="upload.status === 'failed' && upload.error" class="mt-0.5 block text-[11px] leading-4 text-rose-600">{{ upload.error }}</span>
          </div>
          <button
            v-if="upload.status === 'failed' && upload.file"
            type="button"
            :disabled="disabled"
            class="grid size-7 shrink-0 place-items-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
            :title="$t('feedback.form.upload.retry')"
            :aria-label="$t('feedback.form.upload.retry')"
            @click="retry(upload)"
          >
            <LucideIcon :icon="RotateCcw" class="size-3.5" />
          </button>
          <button
            type="button"
            :disabled="disabled"
            class="grid size-7 shrink-0 place-items-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
            :title="$t('feedback.form.upload.remove')"
            :aria-label="$t('feedback.form.upload.remove')"
            @click="remove(upload)"
          >
            <LucideIcon :icon="X" class="size-4" />
          </button>
        </li>
      </ul>

      <p v-if="!compact" class="mt-1.5 text-[11px] leading-5 text-slate-400">{{ $t('feedback.form.upload.hint', { count: FEEDBACK_MAX_IMAGES }) }}</p>
      <p v-if="notice || message" class="mt-1 text-xs font-medium text-rose-600">{{ message || notice }}</p>
    </template>
  </div>
</template>
