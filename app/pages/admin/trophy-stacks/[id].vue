<script setup lang="ts">
import { ArrowLeft, Ban, ExternalLink, Gamepad2, Layers2, Pencil, Undo2 } from 'lucide'
import type { AdminStackLanguageCell, AdminTrophySetDetail, AdminTrophyStackDetail } from '~/types/admin'
import { adminDate } from '~/utils/admin'
import { adminLanguageName, adminSetLabel, STACK_OTHER_REASON } from '~/utils/adminTrophySet'

/**
 * One stack as a whole (docs/api/admin/trophy-stacks): its sets, where each
 * set's front page gets every language from (its own, borrowed from which set,
 * or a manual translation hosted where), the manual translations and the sets
 * ticked for them, tips, and the sets of the same game left out and why.
 * `{id}` is any set of the stack. Excluding a set (or taking one back) uses the
 * trophy-set endpoint and reloads.
 */
definePageMeta({ layout: 'admin', auth: { roles: 'admin' } })

const api = useAdminApi()
const route = useRoute()
const id = computed(() => Number(route.params.id))

const stack = ref<AdminTrophyStackDetail | null>(null)
const loading = ref(false)
const loadError = ref<any>(null)
async function load() {
  loading.value = true
  loadError.value = null
  try {
    stack.value = await api.get<AdminTrophyStackDetail>(`/trophy-stacks/${id.value}`)
  } catch (e) {
    loadError.value = e
  } finally {
    loading.value = false
  }
}
onMounted(load)
watch(id, load)

const members = computed(() => stack.value?.members ?? [])
const memberIds = computed(() => new Set(members.value.map(m => m.id)))
const inStack = computed(() => stack.value?.status === 'ok' && members.value.length > 1)
const statusLabel = computed(() => {
  switch (stack.value?.status) {
    case 'ok': return members.value.length > 1 ? `镜像版本共 ${members.value.length} 套` : '没有镜像版本'
    case 'excluded': return '这套已移出镜像版本'
    case 'no_game': return '没关联游戏，不参与镜像版本判断'
    case 'pending': return '奖杯构成还没计算'
    default: return ''
  }
})
const trophyTotal = (counts: Record<string, number> | null) =>
  counts ? (counts.platinum ?? 0) + (counts.gold ?? 0) + (counts.silver ?? 0) + (counts.bronze ?? 0) : 0
const setLabel = (setId: number) => {
  const member = members.value.find(m => m.id === setId)
  return member ? adminSetLabel(member) : `#${setId}`
}

// ── Language matrix ─────────────────────────────────────────────────────────
type CellKind = 'own' | 'default' | 'borrowed' | 'manual' | 'none'
function cellKind(cell: AdminStackLanguageCell | null): CellKind {
  if (!cell) return 'none'
  if (cell.source === 'manual') return 'manual'
  if (cell.from_trophy_set_id) return 'borrowed'
  return cell.is_default ? 'default' : 'own'
}
const CELL_CLASS: Record<CellKind, string> = {
  default: 'bg-amber-50 text-amber-700 font-semibold',
  own: 'bg-emerald-50 text-emerald-700',
  borrowed: 'bg-sky-50 text-sky-700',
  manual: 'border border-dashed border-violet-200 bg-violet-50 text-violet-700',
  none: 'text-slate-300',
}
function cellText(cell: AdminStackLanguageCell | null): string {
  switch (cellKind(cell)) {
    case 'default': return '默认'
    case 'own': return '官方'
    case 'borrowed': return `← #${cell!.from_trophy_set_id}`
    case 'manual': return `人工 #${cell!.host_set_id}`
    default: return '—'
  }
}
function cellTitle(cell: AdminStackLanguageCell | null, memberId: number, language: string): string {
  const name = `${setLabel(memberId)} 的${adminLanguageName(language)}`
  switch (cellKind(cell)) {
    case 'default': return `${name}：PSN 官方，默认语言`
    case 'own': return `${name}：PSN 官方翻译`
    case 'borrowed': return `${name}：本套没有，前台显示镜像版本 ${setLabel(cell!.from_trophy_set_id!)} 的官方翻译`
    case 'manual': return `${name}：人工翻译，托管在 ${setLabel(cell!.host_set_id!)}`
    default: return `${name}：没有`
  }
}
// Languages a set has only because of the stack: what the stack adds per set.
const borrowedCount = (index: number) => (stack.value?.languages ?? []).filter(l => cellKind(l.cells[index] ?? null) === 'borrowed').length

// ── Exclude / take back ─────────────────────────────────────────────────────
const busy = ref(false)
const actionError = ref<any>(null)
async function setExcluded(setId: number, excluded: boolean) {
  const message = excluded
    ? `把 ${setLabel(setId)} 移出镜像版本？立即生效：它不再借出、借入翻译和 tip；它托管的人工翻译对其他版本暂不生效（勾选保留）。`
    : `让 #${setId} 重新成为镜像版本？奖杯构成相同的话立即生效，互相显示翻译和 tip。`
  if (!window.confirm(message)) return
  busy.value = true
  actionError.value = null
  try {
    await api.write<AdminTrophySetDetail>(`/trophy-sets/${setId}/stack`, { excluded }, 'put')
    // The page is keyed by a set: excluding that one would leave it alone, so follow the rest of the stack.
    const next = excluded && setId === id.value ? members.value.find(m => m.id !== setId)?.id : undefined
    if (next) await navigateTo(`/admin/trophy-stacks/${next}`)
    else await load()
  } catch (e) {
    actionError.value = e
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <AdminPageHeader :icon="Layers2" :title="stack?.game?.name ?? (members[0]?.name || '镜像版本')">
    <NuxtLink to="/admin/trophy-stacks" class="admin-button"><LucideIcon :icon="ArrowLeft" class="size-3.5" />全部镜像版本</NuxtLink>
    <NuxtLink v-if="stack?.game" :to="`/admin/games/${stack.game.id}`" class="admin-button"><LucideIcon :icon="Gamepad2" class="size-3.5" />游戏 #{{ stack.game.id }}</NuxtLink>
    <a v-if="stack" :href="`/trophies/${stack.trophy_set_id}`" target="_blank" rel="noopener" class="admin-button" :title="`在前台打开 ${setLabel(stack.trophy_set_id)}`"><LucideIcon :icon="ExternalLink" class="size-3.5" />前台 #{{ stack.trophy_set_id }}</a>
  </AdminPageHeader>

  <AdminError :error="loadError" />
  <div v-if="loading && !stack" class="admin-panel space-y-3 p-4" aria-busy="true">
    <div v-for="i in 5" :key="i" class="h-10 animate-pulse rounded-md bg-slate-100" />
  </div>

  <template v-else-if="stack">
    <div class="-mt-2 flex flex-wrap items-center gap-1.5">
      <span class="inline-flex items-center gap-1 rounded-full px-2 py-px text-[11px] font-semibold" :class="inStack ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'">
        <LucideIcon :icon="Layers2" class="size-3" />{{ statusLabel }}
      </span>
      <span class="admin-count">{{ trophyTotal(members[0]?.defined_trophies ?? null) }} 个奖杯</span>
      <span class="admin-count">{{ members.reduce((n, m) => n + m.owners, 0).toLocaleString() }} 名玩家</span>
      <span class="admin-count" title="各套 tip 合计；前台镜像版本的同一奖杯下每人只显示一条">tip {{ stack.tips.total }} 条，前台显示 {{ stack.tips.shown }} 条</span>
      <span v-if="stack.structure_signature" class="admin-count font-mono" title="奖杯构成指纹">{{ stack.structure_signature.slice(0, 12) }}</span>
    </div>
    <p v-if="stack.status === 'excluded'" class="text-xs text-slate-500">#{{ stack.trophy_set_id }} 已移出镜像版本，它的语言、人工翻译、tip 只留在它自己身上。构成相同的奖杯组列在下面「同一游戏的其他奖杯组」里。</p>
    <p v-else-if="stack.status === 'pending'" class="text-xs text-slate-500">等下一次同步，或运行 trophy:backfill-structure-signatures。</p>
    <AdminError :error="actionError" />

    <!-- Sets -->
    <section class="admin-panel">
      <header class="admin-panel-head">
        <h2 class="admin-panel-title">奖杯组</h2>
        <span class="text-xs text-slate-400">按玩家数排列，借翻译时排在前面的优先</span>
      </header>
      <div class="overflow-x-auto">
        <table class="w-full text-[13px]">
          <thead class="border-b border-slate-200 bg-slate-50 text-left text-xs text-slate-500">
            <tr>
              <th class="px-4 py-2 font-medium">奖杯组</th>
              <th class="px-3 py-2 font-medium">默认语言</th>
              <th class="px-3 py-2 text-right font-medium">官方语言</th>
              <th class="px-3 py-2 text-right font-medium">借来</th>
              <th class="px-3 py-2 text-right font-medium">玩家</th>
              <th class="px-3 py-2 text-right font-medium">tip</th>
              <th class="px-3 py-2 font-medium">最近更新</th>
              <th class="px-4 py-2" />
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr v-for="(member, index) in members" :key="member.id" :class="member.id === stack.trophy_set_id ? 'bg-slate-50/60' : ''">
              <td class="px-4 py-2.5">
                <span class="flex min-w-72 items-center gap-2.5">
                  <AdminCdnImage :src="member.icon_url" :class="member.platform.includes('PS5') ? 'size-9' : 'h-9 w-[65px]'" class="shrink-0" />
                  <span class="min-w-0">
                    <span class="flex items-center gap-1.5">
                      <NuxtLink :to="`/admin/trophy-sets/${member.id}`" class="font-semibold text-slate-900 hover:underline">{{ adminSetLabel(member) }}</NuxtLink>
                      <span class="font-mono text-[11px] text-slate-400">{{ member.np_communication_id }}</span>
                    </span>
                    <span class="block max-w-xs truncate text-xs text-slate-500">{{ member.name }}</span>
                  </span>
                </span>
              </td>
              <td class="whitespace-nowrap px-3 py-2.5 text-slate-600">{{ adminLanguageName(member.default_language) }}</td>
              <td class="px-3 py-2.5 text-right tabular-nums text-slate-600" :title="member.official_languages.map(adminLanguageName).join('、')">{{ member.official_languages.length }}</td>
              <td class="px-3 py-2.5 text-right tabular-nums" :class="borrowedCount(index) ? 'font-semibold text-sky-700' : 'text-slate-300'">{{ borrowedCount(index) || '—' }}</td>
              <td class="px-3 py-2.5 text-right tabular-nums text-slate-600">{{ member.owners.toLocaleString() }}</td>
              <td class="px-3 py-2.5 text-right tabular-nums text-slate-600">{{ member.tip_count || '—' }}</td>
              <td class="whitespace-nowrap px-3 py-2.5 tabular-nums text-slate-500">{{ member.updated_at ? adminDate(member.updated_at) : '—' }}</td>
              <td class="whitespace-nowrap px-4 py-2.5 text-right">
                <span class="inline-flex items-center gap-1.5">
                  <NuxtLink :to="`/admin/trophy-sets/${member.id}`" class="admin-button h-7 px-2 text-xs"><LucideIcon :icon="Pencil" class="size-3.5" />编辑</NuxtLink>
                  <a :href="`/trophies/${member.id}`" target="_blank" rel="noopener" class="admin-button h-7 px-2 text-xs"><LucideIcon :icon="ExternalLink" class="size-3.5" />前台</a>
                  <button v-if="inStack" type="button" class="admin-button h-7 px-2 text-xs text-red-700 hover:border-red-200 hover:bg-red-50 hover:text-red-800" :disabled="busy" @click="setExcluded(member.id, true)"><LucideIcon :icon="Ban" class="size-3.5" />排除</button>
                  <button v-else-if="stack.excluded && member.id === stack.trophy_set_id" type="button" class="admin-button h-7 px-2 text-xs" :disabled="busy" @click="setExcluded(member.id, false)"><LucideIcon :icon="Undo2" class="size-3.5" />取消排除</button>
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- Where each set's languages come from -->
    <section v-if="stack.languages.length" class="admin-panel">
      <header class="admin-panel-head">
        <h2 class="admin-panel-title">语言</h2>
        <span class="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span class="rounded px-1.5 py-px" :class="CELL_CLASS.default">默认</span>
          <span class="rounded px-1.5 py-px" :class="CELL_CLASS.own">官方</span>
          <span class="rounded px-1.5 py-px" :class="CELL_CLASS.borrowed">← #借自</span>
          <span class="rounded px-1.5 py-px" :class="CELL_CLASS.manual">人工 #托管</span>
        </span>
      </header>
      <div class="overflow-x-auto">
        <table class="text-[12px]">
          <thead class="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
            <tr>
              <th class="sticky left-0 bg-slate-50 px-4 py-2 text-left font-medium">语言</th>
              <th v-for="member in members" :key="member.id" class="whitespace-nowrap px-2 py-2 text-center font-medium" :class="member.id === stack.trophy_set_id ? 'text-slate-900' : ''">
                <NuxtLink :to="`/admin/trophy-sets/${member.id}`" class="hover:underline">#{{ member.id }}</NuxtLink>
                <span class="block text-[11px] font-normal text-slate-400">{{ [member.platform.join('/'), member.region].filter(Boolean).join(' · ') }}</span>
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr v-for="row in stack.languages" :key="row.language_code">
              <td class="sticky left-0 whitespace-nowrap bg-white px-4 py-1.5">
                <span class="text-slate-900">{{ adminLanguageName(row.language_code) }}</span>
                <span class="ml-1.5 font-mono text-[11px] text-slate-400">{{ row.language_code }}</span>
              </td>
              <td v-for="(cell, index) in row.cells" :key="members[index]?.id ?? index" class="px-2 py-1.5 text-center">
                <span class="inline-block min-w-14 whitespace-nowrap rounded px-1.5 py-px tabular-nums" :class="CELL_CLASS[cellKind(cell)]" :title="cellTitle(cell, members[index]!.id, row.language_code)">{{ cellText(cell) }}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- Manual translations hosted here -->
    <section v-if="stack.manual_translations.length" class="admin-panel">
      <header class="admin-panel-head">
        <h2 class="admin-panel-title">人工翻译</h2>
        <span class="text-xs text-slate-400">托管在组里各套上的，以及勾选了它的奖杯组</span>
      </header>
      <ul class="divide-y divide-slate-100">
        <li v-for="t in stack.manual_translations" :key="`${t.language_code}-${t.host.id}`" class="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-2.5 text-[13px]">
          <span class="w-24 shrink-0 font-medium text-slate-900">{{ adminLanguageName(t.language_code) }}</span>
          <span class="min-w-0 flex-1 truncate text-slate-600">{{ t.name }}</span>
          <span class="text-xs text-slate-500">托管在 <NuxtLink :to="`/admin/trophy-sets/${t.host.id}`" class="font-medium text-violet-700 hover:underline">{{ adminSetLabel(t.host) }}</NuxtLink></span>
          <span class="flex flex-wrap gap-1">
            <span
              v-for="target in t.targets"
              :key="target"
              class="rounded px-1.5 py-px text-[11px]"
              :class="memberIds.has(target) ? 'bg-violet-50 text-violet-700' : 'bg-amber-50 text-amber-700'"
              :title="memberIds.has(target) ? '勾选了这份翻译' : '勾选了，但已不是镜像版本，暂不生效'"
            >{{ setLabel(target) }}</span>
          </span>
          <span v-if="t.taken_over_by" class="rounded-full bg-slate-100 px-2 py-px text-[11px] font-semibold text-slate-500">已被 #{{ t.taken_over_by.id }} 的官方翻译接管</span>
        </li>
      </ul>
    </section>

    <!-- Same game, left out -->
    <section v-if="stack.others.length" class="admin-panel">
      <header class="admin-panel-head">
        <h2 class="admin-panel-title">同一游戏的其他奖杯组</h2>
      </header>
      <ul class="divide-y divide-slate-100">
        <li v-for="other in stack.others" :key="other.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 text-[13px]">
          <NuxtLink :to="`/admin/trophy-stacks/${other.id}`" class="font-medium text-slate-800 hover:underline">{{ adminSetLabel(other) }}</NuxtLink>
          <span class="min-w-0 flex-1 truncate text-xs text-slate-400">{{ other.name }} · {{ other.owners.toLocaleString() }} 人</span>
          <span class="shrink-0 rounded-full bg-slate-100 px-2 py-px text-[11px] font-semibold text-slate-500">{{ STACK_OTHER_REASON[other.reason] }}</span>
          <button v-if="other.reason === 'excluded'" type="button" class="admin-button h-7 px-2 text-xs" :disabled="busy" @click="setExcluded(other.id, false)"><LucideIcon :icon="Undo2" class="size-3.5" />取消排除</button>
        </li>
      </ul>
    </section>
  </template>
</template>
