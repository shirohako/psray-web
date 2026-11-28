<script setup lang="ts">
import type { Profile, ShowcaseKey } from '~/services/profile'

/**
 * One profile showcase, picked by key. The API only lists showcases that are
 * on and have something to show (`profile.showcases`); each branch still
 * checks its data, so a stale or partial response renders nothing rather than
 * an empty card.
 */
defineProps<{ showcase: ShowcaseKey; profile: Profile; psnid: string }>()
</script>

<template>
  <ProfileTrophyCalendar v-if="showcase === 'calendar' && profile.calendar?.length" :calendar="profile.calendar" />
  <ProfileShowcaseRarest
    v-else-if="showcase === 'rarest' && profile.rarest_trophies?.length"
    :psnid="psnid"
    :trophies="profile.rarest_trophies"
    :counts="profile.rarity_counts"
  />
  <ProfileShowcaseFeatured
    v-else-if="showcase === 'featured' && profile.featured_trophies?.length"
    :psnid="psnid"
    :trophies="profile.featured_trophies"
  />
  <ProfileShowcaseGames
    v-else-if="showcase === 'games' && profile.favorite_games?.length"
    :psnid="psnid"
    :games="profile.favorite_games"
  />
  <ProfileShowcaseText v-else-if="showcase === 'text_left' && profile.text_left" :text="profile.text_left" />
  <ProfileShowcaseFavoriteScreenshots
    v-else-if="showcase === 'favorite_screenshots' && profile.favorite_screenshots?.length"
    :screenshots="profile.favorite_screenshots"
  />
  <ProfileShowcaseText v-else-if="showcase === 'text_right' && profile.text_right" :text="profile.text_right" />
  <ProfileRecentTips
    v-else-if="showcase === 'tips' && profile.recent_tips?.length"
    :psnid="psnid"
    :tip-count="profile.tip_count"
    :tips="profile.recent_tips"
  />
  <ProfileSocialCard v-else-if="showcase === 'social'" :profile="profile" />
  <ProfileShowcaseAccounts v-else-if="showcase === 'accounts' && profile.accounts?.length" :accounts="profile.accounts" />
  <ProfileShowcaseScreenshots
    v-else-if="showcase === 'screenshots' && profile.screenshots?.items.length"
    :psnid="psnid"
    :screenshots="profile.screenshots.items"
    :total="profile.screenshots.total"
  />
  <ProfileShowcaseShareCard
    v-else-if="showcase === 'share_card' && profile.share_card"
    :psnid="profile.psnid"
    :version="profile.share_card.version"
  />
</template>
