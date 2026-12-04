<script setup lang="ts">
import { ChevronRight } from 'lucide'
import type { RecentSync } from '~/services/sync'
import type { TrophyBrowseItem, TrophyBrowseMeta } from '~/services/trophies'
import { emptyLibraryFilters, trophyBrowsePath, trophyBrowseQuery, type LibraryCategory } from '~/utils/trophyLibrary'

/**
 * Below the hero: what's trending, what was just added, and who synced by hand
 * lately with the game they last played — server-rendered links into the
 * library, to profiles and to those games, so a crawler landing on the homepage
 * can reach the rest of the site (`docs/home.md`).
 *
 * The three cards are as tall as the tallest, and each one's footer link sits
 * at its bottom, so their bottoms line up even when a list comes back short.
 *
 * Each section is optional: if its request fails or comes back empty it is
 * left out, and the page still answers 200. Times are not shown, so there is
 * nothing relative to drift between the server render and hydration.
 */
const SET_COUNT = 8

const setsFor = (category: LibraryCategory) =>
  trophyBrowsePath(trophyBrowseQuery(category, emptyLibraryFilters(), 1, SET_COUNT))

// `lazy`: the server still waits for these, client navigation doesn't.
const { data: trending } = useApiFetchRaw<TrophyBrowseItem[], TrophyBrowseMeta>(setsFor('trending'), { lazy: true })
const { data: newest } = useApiFetchRaw<TrophyBrowseItem[], TrophyBrowseMeta>(setsFor('new'), { lazy: true })
// Newest first, at most 8 (as many as the set lists): only syncs people asked for, never the automatic ones.
const { data: recentSyncs } = useApiFetchRaw<RecentSync[]>('/profile/sync/recent', { lazy: true })

const setSections = computed(() => [
  { key: 'trending' as const, items: trending.value?.data ?? [], more: '/trophies' },
  { key: 'new' as const, items: newest.value?.data ?? [], more: '/trophies?category=new' },
].filter(section => section.items.length))

const syncs = computed(() => recentSyncs.value?.data ?? [])
</script>

<template>
  <div v-if="setSections.length || syncs.length" class="grid grid-cols-1 gap-6 lg:grid-cols-3">
    <section
      v-for="section in setSections"
      :key="section.key"
      class="flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm"
      :aria-labelledby="`home-hub-${section.key}`"
    >
      <h2 :id="`home-hub-${section.key}`" class="border-b border-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-900">
        {{ $t(`library.categories.${section.key}`) }}
      </h2>
      <ul class="divide-y divide-slate-100">
        <li v-for="set in section.items" :key="set.id">
          <AppLink :to="`/trophies/${set.id}`" class="flex items-center gap-3 px-4 py-2 transition hover:bg-slate-50">
            <img :src="set.icon_url" :alt="set.localized_name" loading="lazy" class="size-9 shrink-0 rounded-md bg-slate-100 object-cover">
            <span class="min-w-0 flex-1">
              <span class="block truncate text-sm font-medium text-slate-800">{{ set.localized_name }}</span>
              <span class="block text-[11px] text-slate-400">{{ set.platform.map(platformLabel).join(' / ') }}</span>
            </span>
          </AppLink>
        </li>
      </ul>
      <AppLink :to="section.more" class="mt-auto flex items-center justify-center gap-1 border-t border-slate-100 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900">
        {{ $t('home.hub.viewAll') }}
        <LucideIcon :icon="ChevronRight" class="size-3.5" />
      </AppLink>
    </section>

    <section v-if="syncs.length" class="flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm" aria-labelledby="home-hub-syncs">
      <h2 id="home-hub-syncs" class="border-b border-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-900">
        {{ $t('home.hub.recentSyncs') }}
      </h2>
      <!-- Same row height as the set lists, so the three cards line up. The
           profile link covers the row; the game icon is its own link on top. -->
      <ul class="divide-y divide-slate-100">
        <li v-for="item in syncs" :key="item.user_id" class="relative flex items-center gap-3 px-4 py-2 transition hover:bg-slate-50">
          <img :src="item.avatar_url" alt="" loading="lazy" class="size-9 shrink-0 rounded-full bg-slate-100 object-cover">
          <span class="min-w-0 flex-1">
            <AppLink :to="`/p/${item.psnid}`" class="block truncate text-sm font-medium text-slate-800 after:absolute after:inset-0">{{ item.psnid }}</AppLink>
            <i18n-t v-if="item.game" keypath="home.hub.playing" tag="span" scope="global" class="block truncate text-[11px] text-slate-400">
              <template #game>
                <span :lang="contentLang(item.game.display_language, item.game.localized_name)">{{ item.game.localized_name }}</span>
              </template>
            </i18n-t>
            <span v-else class="block text-[11px] text-slate-400">Lv {{ item.trophy_level }}</span>
          </span>
          <AppLink v-if="item.game" :to="`/trophies/${item.game.id}`" class="relative z-10 shrink-0 rounded-md transition hover:opacity-80">
            <img :src="item.game.icon_url" :alt="item.game.localized_name" loading="lazy" class="size-8 rounded-md bg-slate-100 object-cover ring-1 ring-slate-200">
          </AppLink>
        </li>
      </ul>
      <AppLink to="/sync" class="mt-auto flex items-center justify-center gap-1 border-t border-slate-100 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900">
        {{ $t('home.hub.syncYours') }}
        <LucideIcon :icon="ChevronRight" class="size-3.5" />
      </AppLink>
    </section>
  </div>
</template>
