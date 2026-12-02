<script setup lang="ts">
import { ExternalLink, Info, ListFilter, ScanSearch, Search } from 'lucide'
import {
  PLAY_CHECK_STATUS_NOTES,
  PLAY_CHECK_VERDICTS,
  adminDate,
  adminDuration,
  adminParseTrophySetRef,
} from '~/utils/admin'
import { TROPHY_TYPE_DOT, TROPHY_TYPE_LABEL } from '~/utils/adminTrophySet'
import type { AdminTrophySet, PlayCheckResult } from '~/types/admin'
/**
 * "Is this normal play?": score one player's trophy timeline on a hot trophy
 * set against the set's play model, and list the evidence. Read-only. The
 * panel of `/admin/play-check`; `?psnid=…&trophy_set=…` runs a check on open.
 */
const api = useAdminApi()
const route = useRoute()
const psnid = ref(typeof route.query.psnid === 'string' ? route.query.psnid : ''),
  setText = ref(
    typeof route.query.trophy_set === 'string' ? route.query.trophy_set : '',
  ),
  // The picked set's name, shown next to the field until the text is edited.
  picked = ref<{ ref: string; name: string } | null>(null),
  picking = ref(false),
  result = ref<PlayCheckResult | null>(null),
  loading = ref(false),
  error = ref<any>(null)
let generation = 0
const setRef = computed(() => adminParseTrophySetRef(setText.value))
const setInvalid = computed(() => !!setText.value.trim() && !setRef.value)
const ready = computed(() => !!psnid.value.trim() && !!setRef.value)

function pick(set: AdminTrophySet) {
  setText.value = String(set.id)
  picked.value = { ref: String(set.id), name: set.name }
  picking.value = false
}
function hint(e: any) {
  switch (e?.code) {
    case 'USER_NOT_FOUND':
      return '本站没有这个 PSN ID 的用户。只能检测已同步过的用户，请核对拼写。'
    case 'TROPHY_SET_NOT_FOUND':
      return '没有这个奖杯组，请核对 ID 或 NPWR。'
    default:
      return ''
  }
}
async function check() {
  if (!ready.value) return
  const current = ++generation
  loading.value = true
  error.value = null
  result.value = null
  try {
    const data = await api.get<PlayCheckResult>('/play-check', {
      psnid: psnid.value.trim(),
      trophy_set: setRef.value,
    })
    if (current === generation) result.value = data
  } catch (e) {
    if (current === generation) error.value = e
  } finally {
    if (current === generation) loading.value = false
  }
}
onMounted(() => {
  if (ready.value) check()
})

const verdict = computed(() =>
  result.value?.verdict ? PLAY_CHECK_VERDICTS[result.value.verdict] : null,
)
const DIMENSIONS = [
  { key: 'position', label: '固定位置', note: '奖杯是第几个拿到的' },
  { key: 'order', label: '相对顺序', note: '两个奖杯谁先谁后' },
  { key: 'time', label: '相对时间', note: '两个奖杯之间隔了多久' },
] as const
const percent = (share: number) =>
  share >= 1 ? '全部' : `${Number((share * 100).toFixed(2))}%`
const gap = (seconds: number | null) =>
  seconds === null
    ? ''
    : seconds === 0
      ? '同一秒'
      : `+${adminDuration(seconds * 1000)}`
// Rows named by evidence: strong evidence in red, the rest in amber.
const flagTone = (weight: number | null) =>
  weight === null ? '' : weight >= 3 ? 'bg-red-50/70' : 'bg-amber-50/60'
</script>
<template>
  <section class="admin-panel overflow-hidden">
    <form
      class="grid gap-x-3 gap-y-3 border-b border-slate-200 bg-slate-50/70 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end"
      @submit.prevent="check"
    >
      <div>
        <label
          for="admin-play-check-psnid"
          class="mb-1.5 block text-xs font-medium text-slate-700"
          >PSN ID</label
        >
        <input
          id="admin-play-check-psnid"
          v-model="psnid"
          autocomplete="off"
          spellcheck="false"
          maxlength="64"
          placeholder="本站已同步的 PSN ID"
          class="admin-input"
        />
      </div>
      <div>
        <label
          for="admin-play-check-set"
          class="mb-1.5 block text-xs font-medium text-slate-700"
          >奖杯组
          <span
            v-if="picked && picked.ref === setText.trim()"
            class="font-normal text-slate-500"
            >· {{ picked.name }}</span
          ></label
        >
        <div class="flex gap-2">
          <input
            id="admin-play-check-set"
            v-model="setText"
            autocomplete="off"
            spellcheck="false"
            maxlength="200"
            placeholder="ID、NPWR 或奖杯页链接"
            class="admin-input"
            :class="setInvalid ? 'border-red-300' : ''"
          />
          <button
            type="button"
            class="admin-button shrink-0"
            @click="picking = true"
          >
            <LucideIcon :icon="ListFilter" class="size-3.5" />搜索
          </button>
        </div>
      </div>
      <button
        class="admin-button admin-primary"
        :disabled="!ready || loading"
      >
        <LucideIcon :icon="Search" class="size-3.5" />{{
          loading ? '检测中…' : '检测'
        }}
      </button>
      <p class="text-xs text-slate-500 sm:col-span-3">
        <template v-if="setInvalid"
          ><span class="text-red-600"
            >奖杯组要填数据库 ID、NPWR ID 或奖杯页链接。</span
          ></template
        >
        <template v-else
          >只有热门奖杯组（站内白金 2000
          人以上）可以检测。检测只读数据，不请求 PSN。</template
        >
      </p>
    </form>

    <div v-if="error" class="space-y-3 p-5">
      <AdminError :error="error" />
      <p v-if="hint(error)" class="text-[13px] text-slate-600">
        {{ hint(error) }}
      </p>
    </div>
    <div v-else-if="loading" class="space-y-3 p-5" aria-busy="true">
      <div class="h-0.5 overflow-hidden rounded-full bg-slate-100">
        <div class="animate-admin-progress h-full w-1/3 bg-slate-900" />
      </div>
      <div
        v-for="i in 4"
        :key="i"
        class="h-9 animate-pulse rounded-md bg-slate-100"
      />
    </div>
    <p v-else-if="!result" class="p-5 text-[13px] text-slate-500">
      输入 PSN ID
      和奖杯组后检测。扣分来自三类规律：固定位置、相对顺序、相对时间——都是这款游戏里
      99% 以上白金玩家遵守的规律。
    </p>

    <div v-else class="space-y-5 p-5">
      <!-- Who and what -->
      <div class="flex items-center gap-3">
        <AdminCdnImage
          :src="result.trophy_set.icon_url"
          :class="
            result.trophy_set.platform.includes('PS5')
              ? 'size-12'
              : 'h-12 w-[86px]'
          "
          class="shrink-0"
        />
        <div class="min-w-0 text-[13px]">
          <p class="flex flex-wrap items-center gap-x-2 gap-y-1">
            <a
              :href="`/p/${encodeURIComponent(result.user.psnid)}`"
              target="_blank"
              rel="noopener"
              class="inline-flex items-center gap-1 text-base font-semibold text-slate-950 hover:underline"
              >{{ result.user.psnid
              }}<LucideIcon :icon="ExternalLink" class="size-3 text-slate-400"
            /></a>
            <span class="text-slate-400">@</span>
            <a
              :href="`/trophies/${result.trophy_set.id}`"
              target="_blank"
              rel="noopener"
              class="inline-flex min-w-0 items-center gap-1 font-medium text-slate-900 hover:underline"
              ><span class="truncate">{{ result.trophy_set.name }}</span
              ><LucideIcon
                :icon="ExternalLink"
                class="size-3 shrink-0 text-slate-400"
            /></a>
          </p>
          <p class="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
            <span class="admin-count font-mono">{{
              result.trophy_set.np_communication_id
            }}</span>
            <span
              v-for="platform in result.trophy_set.platform"
              :key="platform"
              class="admin-count"
              >{{ platform }}</span
            >
            <template v-if="result.progress">
              <span
                >进度 {{ result.progress.progress }}%{{
                  result.progress.earned_platinum ? ' · 已白金' : ''
                }}</span
              >
              <span
                >· {{ adminDate(result.progress.first_earned_at) }} →
                {{ adminDate(result.progress.last_earned_at) }}</span
              >
            </template>
          </p>
        </div>
      </div>

      <!-- Save-import hint -->
      <div
        v-for="item in result.hints"
        :key="item.trophy_set.id"
        class="flex items-start gap-2 rounded-lg border border-sky-200 bg-sky-50/70 p-3 text-[13px] text-sky-900"
      >
        <LucideIcon :icon="Info" class="mt-px size-4 shrink-0 text-sky-600" />
        <p>
          该玩家在镜像版本
          <a
            :href="`/trophies/${item.trophy_set.id}`"
            target="_blank"
            rel="noopener"
            class="font-medium underline"
            >#{{ item.trophy_set.id }} {{ item.trophy_set.name }}（{{
              item.trophy_set.platform.join(' / ')
            }}）</a
          >
          上有 {{ item.progress }}% 进度（{{ adminDate(item.first_earned_at) }}
          → {{ adminDate(item.last_earned_at) }}）。成片奖杯同时解锁可能来自存档导入或跨版本自动弹出。
        </p>
      </div>

      <!-- Not scored -->
      <p
        v-if="result.status !== 'ok'"
        class="rounded-lg border border-slate-200 bg-slate-50 p-3 text-[13px] text-slate-700"
      >
        {{ PLAY_CHECK_STATUS_NOTES[result.status] }}
      </p>

      <!-- Verdict -->
      <template v-else-if="verdict">
        <div class="rounded-lg border p-4" :class="verdict.tone">
          <div class="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
            <div>
              <p class="text-xs opacity-70">结论</p>
              <p class="text-xl font-semibold">{{ verdict.label }}</p>
            </div>
            <dl class="flex flex-wrap gap-x-6 gap-y-2 text-[13px]">
              <div>
                <dt class="text-xs opacity-70">正常度</dt>
                <dd class="font-semibold tabular-nums">
                  {{ result.normality }} / 100
                </dd>
              </div>
              <div>
                <dt class="text-xs opacity-70">总扣分</dt>
                <dd class="font-semibold tabular-nums">{{ result.score }}</dd>
              </div>
              <div>
                <dt class="text-xs opacity-70">比多少参考玩家更异常</dt>
                <dd class="font-semibold tabular-nums">
                  {{ percent(result.percentile ?? 0) }}
                </dd>
              </div>
            </dl>
          </div>
          <p class="mt-2 text-xs opacity-80">{{ verdict.note }}</p>
        </div>

        <dl class="grid gap-3 sm:grid-cols-3">
          <div
            v-for="d in DIMENSIONS"
            :key="d.key"
            class="rounded-lg border border-slate-200 p-3"
          >
            <dt class="text-xs text-slate-500">
              {{ d.label }}
              <span class="text-slate-400">· {{ d.note }}</span>
            </dt>
            <dd
              class="mt-1 text-lg font-semibold tabular-nums"
              :class="
                result.dimensions?.[d.key] ? 'text-slate-950' : 'text-slate-300'
              "
            >
              {{ result.dimensions?.[d.key] ? `−${result.dimensions[d.key]}` : '0' }}
            </dd>
            <dd
              v-if="result.violation_counts && result.model?.rule_counts"
              class="mt-0.5 text-xs tabular-nums text-slate-500"
            >
              违反 {{ result.violation_counts[d.key].toLocaleString() }} /
              {{ result.model.rule_counts[d.key].toLocaleString() }} 条
            </dd>
          </div>
        </dl>

        <!-- Evidence -->
        <section>
          <h3
            class="mb-2 flex items-center gap-2 text-[13px] font-semibold text-slate-900"
          >
            <LucideIcon :icon="ScanSearch" class="size-4 text-slate-400" />证据
            <span class="font-normal tabular-nums text-slate-400"
              >{{ result.evidence_total }} 条<template
                v-if="(result.evidence_total ?? 0) > (result.evidence?.length ?? 0)"
                >，显示扣分最高的 {{ result.evidence?.length }} 条</template
              ></span
            >
          </h3>
          <p
            v-if="!result.evidence?.length"
            class="rounded-lg border border-slate-200 p-3 text-[13px] text-slate-500"
          >
            没有违反任何规律。
          </p>
          <ul
            v-else
            class="divide-y divide-slate-100 rounded-lg border border-slate-200"
          >
            <li
              v-for="(item, index) in result.evidence"
              :key="index"
              class="flex items-start gap-3 px-3 py-2.5 text-[13px]"
            >
              <span
                class="mt-px w-11 shrink-0 text-right font-mono text-xs font-semibold tabular-nums"
                :class="item.weight >= 3 ? 'text-red-600' : 'text-amber-600'"
                >−{{ item.weight }}</span
              >
              <div class="min-w-0 flex-1">
                <p class="text-slate-800">
                  <span
                    v-if="item.hard"
                    class="mr-1.5 rounded-full bg-red-100 px-1.5 py-px text-[11px] font-semibold text-red-700"
                    >不可能</span
                  >{{ item.summary }}
                </p>
                <p
                  v-if="item.trophies.length"
                  class="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-slate-500"
                >
                  <span
                    v-for="trophy in item.trophies"
                    :key="trophy.id"
                    class="inline-flex items-center gap-1.5"
                    ><span
                      class="size-2 shrink-0 rounded-full"
                      :class="TROPHY_TYPE_DOT[trophy.type]"
                      :title="TROPHY_TYPE_LABEL[trophy.type]"
                    />{{ trophy.name }}
                    <span class="font-mono text-[11px] text-slate-400">{{
                      adminDate(trophy.earned_at)
                    }}</span></span
                  >
                </p>
              </div>
            </li>
          </ul>
        </section>
      </template>

      <!-- Timeline -->
      <section v-if="result.timeline.length">
        <h3 class="mb-2 text-[13px] font-semibold text-slate-900">
          奖杯时间线
          <span class="font-normal tabular-nums text-slate-400"
            >{{ result.timeline.length }} 个，按获得时间<template
              v-if="result.status === 'ok'"
              >；底色标出被证据点名的奖杯</template
            ></span
          >
        </h3>
        <ol
          class="divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200"
        >
          <li
            v-for="(trophy, index) in result.timeline"
            :key="trophy.id"
            class="flex items-center gap-3 px-3 py-1.5 text-[13px]"
            :class="flagTone(trophy.flag_weight)"
          >
            <span
              class="w-6 shrink-0 text-right font-mono text-[11px] tabular-nums text-slate-400"
              >{{ index + 1 }}</span
            >
            <AdminCdnImage :src="trophy.icon_url" class="size-7 shrink-0" />
            <span class="flex min-w-0 flex-1 items-center gap-1.5">
              <span
                class="size-2 shrink-0 rounded-full"
                :class="TROPHY_TYPE_DOT[trophy.type]"
                :title="TROPHY_TYPE_LABEL[trophy.type]"
              />
              <span class="truncate text-slate-800">{{ trophy.name }}</span>
              <span
                v-if="trophy.psn_group_id !== 'default'"
                class="admin-count shrink-0"
                >DLC {{ trophy.psn_group_id }}</span
              >
            </span>
            <span
              class="w-28 shrink-0 text-right text-xs tabular-nums"
              :class="
                trophy.gap_seconds !== null && trophy.gap_seconds < 60
                  ? 'font-semibold text-slate-900'
                  : 'text-slate-500'
              "
              >{{ gap(trophy.gap_seconds) }}</span
            >
            <span
              class="hidden w-36 shrink-0 text-right font-mono text-[11px] text-slate-400 sm:inline"
              >{{ adminDate(trophy.earned_at) }}</span
            >
          </li>
        </ol>
      </section>

      <p v-if="result.model" class="text-xs text-slate-400">
        模型：参考玩家 {{ result.model.reference_count.toLocaleString() }} 人，<template v-if="result.model.rule_counts"
          >规律 {{ playCheckRuleTotal(result.model.rule_counts).toLocaleString() }} 条（位置
          {{ result.model.rule_counts.position.toLocaleString() }} · 顺序
          {{ result.model.rule_counts.order.toLocaleString() }} · 时间
          {{ result.model.rule_counts.time.toLocaleString() }}），</template
        >建于
        {{ adminDate(result.model.built_at) }}。只能发现时间线上留下痕迹的异常；速通、评测版提前游玩、借用他人存档都可能被判为少见或异常。
      </p>
    </div>
  </section>
  <AdminTrophySetPicker
    v-model:open="picking"
    title="选择奖杯组"
    action-label="选择"
    @pick="pick"
  />
</template>
