<script setup lang="ts">
import type { AdminSeriesSet } from '~/types/admin'

/**
 * A trophy set as one compact line in the series editor; actions go in the
 * default slot. The NPWR sits in its own right-hand column so the sets of one
 * stage line up when ordering them; the #ID opens the admin trophy set page.
 */
defineProps<{
  set: AdminSeriesSet
  /** `auto`: put there by automatic grouping and not yet saved by an admin. */
  source?: 'auto' | 'manual'
  /** Already in the series (search and suggestion lists). */
  present?: boolean
}>()
</script>

<template>
  <div class="flex min-w-0 items-center gap-2.5" :class="present ? 'opacity-50' : ''">
    <AdminCdnImage :src="set.icon_url" class="shrink-0 rounded object-cover" :class="set.platform.length === 1 && set.platform[0] === 'PS5' ? 'size-8' : 'h-8 w-[58px]'" />
    <div class="min-w-0 flex-1">
      <p class="truncate text-[13px] font-medium text-slate-900" :title="set.name">{{ set.name }}</p>
      <p class="mt-1 flex flex-wrap items-center gap-1">
        <span v-for="platform in set.platform" :key="platform" class="admin-count rounded" title="平台">{{ platform }}</span>
        <span v-if="!set.platform.length" class="admin-count rounded" title="平台">—</span>
        <span v-if="set.region" class="admin-count rounded" title="地区">{{ set.region }}</span>
        <span class="admin-count rounded" title="玩家数">{{ set.owners.toLocaleString() }} 人</span>
        <span v-if="source === 'auto'" class="admin-count rounded bg-sky-50 text-sky-700" title="自动归类放进来的，保存后变为手动">自动</span>
        <span v-if="present" class="admin-count rounded">已在系列里</span>
      </p>
    </div>
    <div class="flex shrink-0 flex-col items-end gap-1">
      <span class="admin-count rounded font-mono text-slate-700" title="NP Communication ID">{{ set.np_communication_id }}</span>
      <NuxtLink
        :to="`/admin/trophy-sets/${set.id}`"
        target="_blank"
        draggable="false"
        class="admin-count rounded font-mono font-medium text-slate-500 transition hover:bg-slate-200 hover:text-slate-900"
        title="在新标签页打开后台奖杯组"
        @click.stop
      >#{{ set.id }}</NuxtLink>
    </div>
    <slot />
  </div>
</template>
