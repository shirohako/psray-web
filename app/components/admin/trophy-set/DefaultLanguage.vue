<script setup lang="ts">
import { CircleHelp, Lock, Save, WandSparkles } from 'lucide'
import type { AdminTrophySetDetail } from '~/types/admin'
import { adminLanguageName } from '~/utils/adminTrophySet'

/**
 * The set's default language: the language of the texts PSN gives without a
 * language (the base texts). The translation fetch guesses it from the text and
 * can still get it wrong (very little text, many foreign names, a publisher
 * shipping the wrong language). Picking one takes effect at once and sticks through later fetches,
 * unless PSN turns out to have a separate translation in it; handing back
 * queues a fetch that decides again (docs/api/admin/trophy-sets/default-language.md).
 */
const props = defineProps<{ detail: AdminTrophySetDetail }>()
const emit = defineEmits<{ changed: [detail: AdminTrophySetDetail] }>()

const api = useAdminApi()
const busy = ref(false)
const error = ref<any>(null)
const notice = ref('')
const picked = ref('')
watch(() => [props.detail.id, props.detail.default_language], () => {
  picked.value = props.detail.default_language ?? ''
}, { immediate: true })

const current = computed(() => props.detail.default_language ?? null)
const manual = computed(() => !!props.detail.default_language_manual)
const options = computed(() => (props.detail.default_language_candidates ?? []).map(code => ({ code, label: adminLanguageName(code) })))
// Languages PSN has a separate translation in: their texts differ from the default ones.
const translated = computed(() => (props.detail.languages ?? []).filter(l => !l.is_default).map(l => adminLanguageName(l.language_code)))
const canSave = computed(() => !!picked.value && !busy.value && (picked.value !== current.value || !manual.value))

async function send(body: Record<string, unknown>, message: string) {
  busy.value = true
  error.value = null
  notice.value = ''
  try {
    const detail = await api.write<AdminTrophySetDetail>(`/trophy-sets/${props.detail.id}/default-language`, body, 'put')
    notice.value = message
    emit('changed', detail)
  } catch (e) {
    error.value = e
  } finally {
    busy.value = false
  }
}
function save() {
  if (!canSave.value) return
  const code = picked.value
  const name = adminLanguageName(code)
  const manualToo = props.detail.manual_translations?.some(t => t.language_code === code)
  const message = code === current.value
    ? `把${name}锁定为人工指定？之后重新抓取翻译不会再改它。`
    : `把默认语言改成${name}？立即生效，之后重新抓取翻译也沿用它。${manualToo ? `本组的${name}非官方翻译会被视为官方已有，前台不再显示。` : ''}`
  if (!window.confirm(message)) return
  send({ default_language: code }, code === current.value ? `已锁定为${name}` : `默认语言已改为${name}`)
}
function handBack() {
  if (!window.confirm('交还自动判断？会排队重新抓取翻译，按 PSN 的应答重新判断；抓取完成前保持现在的默认语言。')) return
  send({ auto: true }, '已交还自动判断，重新抓取翻译已排队')
}
</script>

<template>
  <section class="admin-panel">
    <div class="flex flex-wrap items-center gap-2 px-4 py-2.5">
      <h2 class="admin-panel-title">默认语言</h2>
      <Tooltip placement="bottom">
        <span tabindex="0" aria-label="说明" class="inline-flex cursor-help rounded-full text-slate-400 hover:text-slate-600"><LucideIcon :icon="CircleHelp" class="size-3.5" /></span>
        <template #content>
          <template v-if="manual">人工指定：重新抓取翻译时沿用；PSN 出了这门语言的单独翻译时作废。</template>
          <template v-else>PSN 不带语言时给的文字（基表里的标题、奖杯名）是哪种语言，抓取翻译时自动判断；判断错了可以在这里改。</template>
          <template v-if="translated.length"><br>有单独官方翻译的语言不在列表里（{{ translated.join('、') }}）。</template>
        </template>
      </Tooltip>
      <select v-model="picked" class="admin-input w-44" aria-label="默认语言" :disabled="busy">
        <option value="" disabled>{{ current ? '选择语言' : '未知，选择语言' }}</option>
        <option v-for="option in options" :key="option.code" :value="option.code" :title="option.code">{{ option.label }}</option>
      </select>
      <span v-if="manual" class="inline-flex items-center gap-1 rounded-full bg-amber-50 px-1.5 py-px text-[11px] font-semibold text-amber-700"><LucideIcon :icon="Lock" class="size-3" />人工指定</span>
      <span v-else class="admin-count">自动判断</span>
      <div class="ml-auto flex flex-wrap items-center gap-2">
        <button v-if="manual" type="button" class="admin-button" :disabled="busy" @click="handBack"><LucideIcon :icon="WandSparkles" class="size-3.5" />交还自动判断</button>
        <button v-if="canSave" type="button" class="admin-button" @click="save">
          <LucideIcon :icon="picked === current ? Lock : Save" class="size-3.5" />{{ picked === current ? '锁定' : '改为默认语言' }}
        </button>
      </div>
    </div>
    <p v-if="notice" class="border-t border-slate-100 px-4 py-2 text-xs text-emerald-700">{{ notice }}</p>
    <AdminError :error="error" class="mx-4 mb-3" />
  </section>
</template>
