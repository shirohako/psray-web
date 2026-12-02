<script setup lang="ts">
/**
 * A small gauge with its needle pushed high: the mark for a total deduction,
 * drawn for this tool instead of a stock icon. Takes the text colour; size it
 * with a class (e.g. `size-3.5`).
 */
</script>

<template>
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M3 16a9 9 0 0 1 18 0" stroke-opacity=".3" stroke-width="2.5" />
    <path d="M3 16a9 9 0 0 1 15.36-6.36" stroke-width="2.5" />
    <path d="m12 16 4.25-4.25" stroke-width="2.25" />
    <circle cx="12" cy="16" r="2" fill="currentColor" stroke="none" />
  </svg>
</template>
