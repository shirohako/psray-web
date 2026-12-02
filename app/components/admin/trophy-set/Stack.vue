<script setup lang="ts">
import { Ban, ExternalLink, Layers, Layers2, Undo2 } from 'lucide'
import type { AdminTrophySetDetail } from '~/types/admin'
import { adminLanguageName, adminSetLabel, STACK_OTHER_REASON, stackStatusLabel } from '~/utils/adminTrophySet'

/**
 * 镜像版本: the versions of the same game with identical trophies
 * (docs/api/admin/trophy-sets/stack.md). They lend each other the official
 * languages they lack, use the manual translations ticked for them and show
 * each other's tips. It is worked out automatically; when a wrong game link
 * happens to match, excluding the set takes it out at once.
 */
const props = defineProps<{ detail: AdminTrophySetDetail }>()
const emit = defineEmits<{ changed: [detail: AdminTrophySetDetail] }>()

const api = useAdminApi()
const busy = ref(false)
const error = ref<any>(null)
const notice = ref('')
const stack = computed(() => props.detail.stack)

async function setExcluded(excluded: boolean) {
  const message = excluded
    ? '把这套移出镜像版本？立即生效：它的语言、人工翻译、留言不再借给其他镜像版本，别的版本也不再借给它；它托管的人工翻译对其他版本暂不生效（勾选保留）。'
    : '取消排除？奖杯构成仍然相同的话，这套立即重新成为镜像版本，互相显示翻译和留言。'
  if (!window.confirm(message)) return
  busy.value = true
  error.value = null
  notice.value = ''
  try {
    const detail = await api.write<AdminTrophySetDetail>(`/trophy-sets/${props.detail.id}/stack`, { excluded }, 'put')
    notice.value = excluded ? '已移出镜像版本' : '已取消排除'
    emit('changed', detail)
  } catch (e) {
    error.value = e
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section v-if="stack" class="admin-panel">
    <header class="admin-panel-head">
      <h2 class="admin-panel-title">镜像版本</h2>
      <div class="flex flex-wrap items-center gap-2">
        <NuxtLink v-if="stack.members.length || stack.others.length" :to="`/admin/trophy-stacks/${detail.id}`" class="admin-button"><LucideIcon :icon="Layers2" class="size-3.5" />镜像版本查看器</NuxtLink>
        <button v-if="stack.excluded" type="button" class="admin-button" :disabled="busy" @click="setExcluded(false)"><LucideIcon :icon="Undo2" class="size-3.5" />取消排除</button>
        <button v-else-if="stack.status === 'ok'" type="button" class="admin-button text-red-700" :disabled="busy" @click="setExcluded(true)"><LucideIcon :icon="Ban" class="size-3.5" />移出镜像版本</button>
      </div>
    </header>

    <div class="space-y-3 px-4 py-3">
      <div class="flex flex-wrap items-center gap-2">
        <LucideIcon :icon="Layers" class="size-4 shrink-0" :class="stack.status === 'ok' && stack.members.length ? 'text-emerald-600' : 'text-slate-400'" />
        <span class="text-[13px] font-semibold text-slate-900">{{ stackStatusLabel(stack) }}</span>
        <span class="text-xs text-slate-500">
          <template v-if="stack.status === 'no_game'">关联游戏后自动判断。</template>
          <template v-else-if="stack.status === 'pending'">等下一次同步，或运行 trophy:backfill-structure-signatures。</template>
          <template v-else-if="stack.status === 'excluded'">这套的语言、人工翻译、留言只留在它自己身上。</template>
          <template v-else>同一游戏、奖杯构成完全一致的版本互相补充官方翻译、共用人工翻译、共享留言。</template>
        </span>
      </div>

      <!-- Languages the front pages borrow -->
      <div v-if="stack.borrowed_languages.length" class="flex flex-wrap items-center gap-1.5 text-xs">
        <span class="text-slate-500">前台借用：</span>
        <span v-for="lang in stack.borrowed_languages" :key="lang.language_code" class="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-px text-slate-700">
          {{ adminLanguageName(lang.language_code) }}<span class="text-slate-400">来自 #{{ lang.from_trophy_set.id }}</span>
        </span>
      </div>

      <!-- The other sets in the stack -->
      <ul v-if="stack.members.length" class="divide-y divide-slate-100 rounded-md border border-slate-200">
        <li v-for="member in stack.members" :key="member.id" class="flex flex-wrap items-start gap-x-3 gap-y-1 px-3 py-2">
          <span class="min-w-0 flex-1">
            <span class="flex flex-wrap items-center gap-1.5">
              <NuxtLink :to="`/admin/trophy-sets/${member.id}`" class="text-[13px] font-semibold text-slate-900 hover:underline">{{ adminSetLabel(member) }}</NuxtLink>
              <span class="admin-count font-mono">{{ member.np_communication_id }}</span>
              <span class="text-xs text-slate-400">{{ member.owners.toLocaleString() }} 人</span>
            </span>
            <span class="mt-0.5 block truncate text-xs text-slate-500">{{ member.name }}</span>
            <span class="mt-1 flex flex-wrap items-center gap-1">
              <span v-for="code in member.official_languages" :key="code" class="rounded bg-slate-100 px-1 font-mono text-[11px] text-slate-600" :title="adminLanguageName(code)">{{ code }}</span>
              <span v-for="code in member.manual_languages" :key="`m-${code}`" class="rounded border border-dashed border-violet-200 bg-violet-50 px-1 font-mono text-[11px] text-violet-700" :title="`${adminLanguageName(code)}人工翻译（托管在这套）`">{{ code }}</span>
            </span>
          </span>
          <a :href="`/trophies/${member.id}`" target="_blank" rel="noopener" class="admin-link shrink-0"><LucideIcon :icon="ExternalLink" class="size-3.5" />前台</a>
        </li>
      </ul>

      <!-- Same game, not in the stack -->
      <div v-if="stack.others.length">
        <p class="mb-1 text-xs text-slate-500">同一游戏、不是镜像版本的奖杯组</p>
        <ul class="divide-y divide-slate-100 rounded-md border border-slate-200">
          <li v-for="other in stack.others" :key="other.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
            <NuxtLink :to="`/admin/trophy-sets/${other.id}`" class="text-[13px] text-slate-700 hover:underline">{{ adminSetLabel(other) }}</NuxtLink>
            <span class="min-w-0 flex-1 truncate text-xs text-slate-400">{{ other.name }}</span>
            <span class="shrink-0 rounded-full bg-slate-100 px-2 py-px text-[11px] font-semibold text-slate-500">{{ STACK_OTHER_REASON[other.reason] }}</span>
          </li>
        </ul>
      </div>
    </div>
    <p v-if="notice" class="border-t border-slate-100 px-4 py-2 text-xs text-emerald-700">{{ notice }}</p>
    <AdminError :error="error" class="mx-4 mb-3" />
  </section>
</template>
