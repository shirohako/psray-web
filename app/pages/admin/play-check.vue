<script setup lang="ts">
import { ScanSearch } from 'lucide'
definePageMeta({ layout: 'admin', auth: { roles: 'admin' } })
</script>
<template>
  <AdminPageHeader
    :icon="ScanSearch"
    title="游玩检测"
    description="是不是正常在玩：拿一名玩家在热门游戏上的奖杯时间线，和绝大多数白金玩家的规律比对。结论只供参考，处罚前请看证据。"
  />
  <AdminPlayCheck />
</template>
