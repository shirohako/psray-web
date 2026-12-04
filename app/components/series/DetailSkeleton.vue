<template>
  <div class="animate-skeleton-in space-y-6" aria-hidden="true">
    <div class="skeleton skeleton-soft h-3 w-40 rounded" />
    <div class="overflow-hidden rounded-xl bg-[#0c0f1a]">
      <div class="space-y-3 px-5 pb-6 pt-[150px] sm:px-8 sm:pt-8">
        <div class="skeleton skeleton-dark h-3 w-16 rounded" />
        <div class="skeleton skeleton-dark h-7 w-56 rounded" />
        <div class="skeleton skeleton-dark h-3.5 w-40 rounded" />
        <div class="flex gap-7 pt-4">
          <div v-for="i in 3" :key="i" class="space-y-2">
            <div class="skeleton skeleton-dark h-6 w-12 rounded" />
            <div class="skeleton skeleton-dark h-3 w-10 rounded" />
          </div>
        </div>
      </div>
      <div class="h-14 border-t border-white/10" />
    </div>
    <div class="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
      <div v-for="i in 3" :key="i" class="border-t border-slate-200 first:border-t-0">
        <div class="flex items-center gap-3 bg-slate-50/80 px-3 py-2.5 sm:px-4">
          <div class="skeleton size-[30px] shrink-0 rounded-full" />
          <div class="skeleton h-10 w-[30px] shrink-0 rounded" />
          <div class="space-y-1.5">
            <div class="skeleton skeleton-soft h-2.5 w-20 rounded" />
            <div class="skeleton h-3.5 w-40 rounded" />
          </div>
        </div>
        <div v-for="j in 2" :key="j" class="flex items-center gap-3 border-t border-slate-100 px-3 py-2 sm:gap-4 sm:pl-[58px]">
          <div class="skeleton h-8 w-[58px] shrink-0 rounded-md" />
          <div class="flex-1 space-y-2">
            <div class="skeleton h-3 w-1/2 rounded" />
            <div class="skeleton skeleton-soft h-3 w-1/3 rounded" />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
