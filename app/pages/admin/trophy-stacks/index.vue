<script setup lang="ts">
import { Layers2 } from 'lucide'
import type { AdminFilter, AdminTrophyStackRow } from '~/types/admin'
import { adminLanguageName, adminSetLabel } from '~/utils/adminTrophySet'

/**
 * 镜像版本查看器: every stack of two or more sets — versions of the same game with
 * identical trophies that share translations and tips — with its sets and
 * languages; a row opens the stack (docs/api/admin/trophy-stacks).
 */
definePageMeta({ layout: 'admin', auth: { roles: 'admin' } })
const columns = [
  { key: 'game', label: '游戏' },
  { key: 'members', label: '镜像版本' },
  { key: 'languages', label: '官方语言' },
  { key: 'owners', label: '玩家' },
]
const filters: AdminFilter[] = [
  { key: 'q', label: '游戏 / 奖杯组标题 / NPWR / #ID' },
  { key: 'sort', label: '排序', options: [
    { value: 'owners', label: '玩家最多' },
    { value: 'sets', label: '套数最多' },
    { value: 'latest', label: '最近有新成员' },
  ] },
]
const trophyTotal = (counts: Record<string, number> | null) =>
  counts ? (counts.platinum ?? 0) + (counts.gold ?? 0) + (counts.silver ?? 0) + (counts.bronze ?? 0) : 0
// Sets that lack languages others have are the ones the stack helps.
const lacking = (row: AdminTrophyStackRow, member: AdminTrophyStackRow['members'][number]) => member.official_languages.length < row.languages.length
</script>
<template>
  <AdminCollection
    :icon="Layers2"
    title="镜像版本"
    description="同一游戏、奖杯构成完全一致的几套奖杯组（地区版、PS4 / PS5 版）互为镜像版本，互相补充官方翻译、共用人工翻译、共享 tip。打开一组可以看到每套每种语言从哪来。"
    endpoint="/trophy-stacks"
    :columns="columns"
    :filters="filters"
    :row-to="(row: AdminTrophyStackRow) => `/admin/trophy-stacks/${row.id}`"
    ><template #cell-game="{ row }"
      ><span class="flex min-w-56 max-w-sm items-center gap-2.5"
        ><AdminCdnImage :src="row.icon_url" class="h-8 w-[58px] shrink-0" /><span class="min-w-0"
          ><NuxtLink :to="`/admin/trophy-stacks/${row.id}`" class="block truncate font-medium text-slate-900 hover:underline" @click.stop>{{ row.game.name ?? row.members[0]?.name }}</NuxtLink
          ><span class="block text-[11px] text-slate-400">游戏 #{{ row.game.id }} · {{ trophyTotal(row.defined_trophies) }} 个奖杯</span></span
        ></span
      ></template
    ><template #cell-members="{ row }"
      ><span class="flex max-w-md flex-wrap gap-1"
        ><span
          v-for="member in row.members"
          :key="member.id"
          class="whitespace-nowrap rounded px-1.5 py-px text-[11px]"
          :class="lacking(row, member) ? 'bg-amber-50 text-amber-800' : 'bg-slate-100 text-slate-600'"
          :title="`${member.name}\n${member.np_communication_id} · ${member.owners.toLocaleString()} 人 · ${member.official_languages.length} 种官方语言`"
          >{{ adminSetLabel(member) }}</span
        ></span
      ></template
    ><template #cell-languages="{ row }"
      ><span class="whitespace-nowrap text-slate-600" :title="row.languages.map(adminLanguageName).join('、')"
        >{{ row.languages.length }} 种<span v-if="row.manual_languages.length" class="ml-1.5 rounded-full border border-dashed border-violet-200 bg-violet-50 px-1.5 text-[11px] text-violet-700">人工 {{ row.manual_languages.length }}</span></span
      ></template
    ><template #cell-owners="{ row }"
      ><span class="tabular-nums text-slate-600">{{ row.owners.toLocaleString() }}</span></template
  ></AdminCollection>
</template>
