<script setup lang="ts">
import type { AdminPsnQueryEndpoint, AdminPsnQueryResult } from '~/types/admin'
import { adminDate, adminDuration } from '~/utils/admin'
/**
 * The "结果" tab of the PSN query page: the bridge's answer laid out per endpoint
 * (profile, game list, trophies…), or its error envelope. Links ask the page to run a
 * follow-up query (`go`), e.g. a game row opens that game's trophies.
 */
const props = defineProps<{ result: AdminPsnQueryResult }>()
const emit = defineEmits<{ go: [key: AdminPsnQueryEndpoint['key'], params: Record<string, string | number>] }>()

const TYPES: Record<string, { label: string; dot: string }> = {
  platinum: { label: '白金', dot: 'bg-sky-500' },
  gold: { label: '金', dot: 'bg-amber-500' },
  silver: { label: '银', dot: 'bg-slate-400' },
  bronze: { label: '铜', dot: 'bg-orange-700' },
}
const ORDER = ['platinum', 'gold', 'silver', 'bronze']

const body = computed<Record<string, any>>(() => props.result.body ?? {})
const failure = computed(() => body.value.error ?? null)
const ok = computed(() => props.result.status !== null && props.result.status < 400 && !failure.value)

const profile = computed<Record<string, any> | null>(() => body.value.profile ?? null)
const account = computed(() => String(profile.value?.accountId ?? body.value.accountId ?? props.result.resolved?.account_id ?? ''))
const summary = computed<Record<string, any> | null>(() => profile.value?.trophySummary ?? body.value.trophySummary ?? null)

function avatarOf(list: unknown): string | null {
  if (!Array.isArray(list)) return null
  const pick = (size: string) => list.find((a: any) => a?.size === size)
  const best = pick('l') ?? pick('xl') ?? pick('m') ?? list[0]
  return (best?.avatarUrl ?? best?.url ?? null) as string | null
}
const avatar = computed(() => avatarOf(profile.value?.avatarUrls ?? body.value.avatars))

function counts(earned: Record<string, number> | undefined) {
  return ORDER.map((type) => ({ type, ...TYPES[type]!, n: Number(earned?.[type] ?? 0) }))
}

// ── 游戏列表 ──
const titles = computed<Record<string, any>[]>(() => (Array.isArray(body.value.trophyTitles) ? body.value.trophyTitles : []))
const offset = computed(() => Number(props.result.query.offset ?? 0))
const limit = computed(() => Number(props.result.query.limit ?? titles.value.length))
const total = computed(() => Number(body.value.totalItemCount ?? titles.value.length))

// ── 奖杯记录 / 奖杯组定义 ──
const earnedList = computed<Record<string, any>[]>(() => (Array.isArray(body.value.trophies) ? body.value.trophies : []))
const earnedCount = computed(() => earnedList.value.filter((t) => t.earned).length)
const definitions = computed<Record<string, any>[]>(() => (Array.isArray(body.value.trophies?.trophies) ? body.value.trophies.trophies : []))
const groups = computed<Record<string, any>[]>(() => (Array.isArray(body.value.trophyGroups) ? body.value.trophyGroups : []))
const groupName = computed(() => Object.fromEntries(groups.value.map((g) => [g.trophyGroupId, g.trophyGroupName])))
</script>
<template>
  <!-- 连不上 bridge -->
  <div v-if="result.transport_error" class="px-4 py-4 text-[13px] text-red-700">
    连不上 bridge「{{ result.bridge.name }}」：{{ result.transport_error }}
  </div>

  <!-- bridge 的错误信封 -->
  <div v-else-if="failure" class="space-y-1.5 px-4 py-4 text-[13px]">
    <p class="font-medium text-red-700">
      <span class="font-mono">{{ failure.code }}</span> · {{ failure.message }}
    </p>
    <p v-if="failure.retryAfterMs" class="text-slate-600">建议 {{ adminDuration(failure.retryAfterMs) }} 后再试。</p>
    <p v-if="failure.upstream" class="text-slate-600">
      Sony 的答复：{{ failure.upstream.endpoint }} · HTTP {{ failure.upstream.status ?? '—' }}
      <template v-if="failure.upstream.code"> · 错误码 <span class="font-mono">{{ failure.upstream.code }}</span></template>
      <template v-if="failure.upstream.message"> · {{ failure.upstream.message }}</template>
    </p>
    <p v-else class="text-slate-500">没有向 Sony 发请求就被 bridge 拒绝了（排不上队、没有可用账号、熔断……）。</p>
  </div>

  <template v-else-if="ok">
    <!-- 资料（按 PSN ID / account_id）与 identity -->
    <div v-if="result.endpoint === 'profile' || result.endpoint === 'accountProfile' || result.endpoint === 'identity'" class="flex flex-wrap gap-4 px-4 py-4">
      <img v-if="avatar" :src="avatar" alt="" referrerpolicy="no-referrer" class="size-16 shrink-0 rounded-full bg-slate-100 object-cover" />
      <div class="min-w-0 flex-1 space-y-2 text-[13px]">
        <div class="text-base font-semibold text-slate-950">{{ profile?.onlineId ?? body.onlineId }}</div>
        <dl class="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-4 gap-y-1">
          <dt class="text-slate-500">account_id</dt>
          <dd class="font-mono">{{ account || '—' }}</dd>
          <template v-if="summary">
            <dt class="text-slate-500">奖杯</dt>
            <dd v-if="summary.level === 0" class="text-amber-700">不公开（等级 0）</dd>
            <dd v-else class="flex flex-wrap items-center gap-x-3">
              <span>等级 <b>{{ summary.level }}</b>（{{ summary.progress ?? 0 }}%）</span>
              <span v-for="c in counts(summary.earnedTrophies)" :key="c.type" class="inline-flex items-center gap-1 tabular-nums">
                <span class="size-2 rounded-full" :class="c.dot" />{{ c.label }} {{ c.n }}
              </span>
            </dd>
          </template>
          <template v-if="profile?.region !== undefined">
            <dt class="text-slate-500">地区</dt>
            <dd>{{ profile.region ?? '—' }}<span v-if="profile.regionSource" class="text-slate-400">（来自 {{ profile.regionSource }}）</span></dd>
          </template>
          <dt class="text-slate-500">Plus / 认证</dt>
          <dd>{{ (profile?.plus ?? body.isPlus) ? '是' : '否' }} / {{ (profile?.isOfficiallyVerified ?? body.isOfficiallyVerified) ? '是' : '否' }}</dd>
          <template v-if="profile?.aboutMe || body.aboutMe">
            <dt class="text-slate-500">简介</dt>
            <dd class="whitespace-pre-line">{{ profile?.aboutMe ?? body.aboutMe }}</dd>
          </template>
          <template v-if="(profile?.languagesUsed ?? body.languages)?.length">
            <dt class="text-slate-500">语言</dt>
            <dd>{{ (profile?.languagesUsed ?? body.languages).join('、') }}</dd>
          </template>
          <template v-if="profile?.npId">
            <dt class="text-slate-500">npId</dt>
            <dd class="font-mono text-slate-500">{{ profile.npId }}</dd>
          </template>
        </dl>
        <div v-if="account" class="flex flex-wrap gap-2 pt-1">
          <button type="button" class="admin-button" @click="emit('go', 'titles', { account, offset: 0 })">游戏列表</button>
          <button v-if="result.endpoint !== 'trophySummary'" type="button" class="admin-button" @click="emit('go', 'trophySummary', { account })">奖杯汇总</button>
        </div>
      </div>
    </div>

    <!-- 奖杯汇总 -->
    <div v-else-if="result.endpoint === 'trophySummary' && summary" class="space-y-3 px-4 py-4 text-[13px]">
      <p v-if="summary.level === 0" class="text-amber-700">奖杯不公开（等级 0）</p>
      <p v-else class="flex flex-wrap items-center gap-x-3">
        <span>等级 <b>{{ summary.level }}</b>（{{ summary.progress ?? 0 }}%）</span>
        <span v-for="c in counts(summary.earnedTrophies)" :key="c.type" class="inline-flex items-center gap-1 tabular-nums">
          <span class="size-2 rounded-full" :class="c.dot" />{{ c.label }} {{ c.n }}
        </span>
      </p>
      <div class="flex gap-2">
        <button type="button" class="admin-button" @click="emit('go', 'titles', { account, offset: 0 })">游戏列表</button>
        <button type="button" class="admin-button" @click="emit('go', 'accountProfile', { account })">完整资料</button>
      </div>
    </div>

    <!-- 游戏列表 -->
    <div v-else-if="result.endpoint === 'titles'">
      <div class="overflow-x-auto">
        <table class="w-full text-[13px]">
          <thead>
            <tr class="text-left text-[12px] text-slate-500">
              <th class="w-14 px-4 py-2" />
              <th class="px-2 py-2 font-medium">游戏</th>
              <th class="px-2 py-2 font-medium">奖杯组</th>
              <th class="px-2 py-2 font-medium">平台</th>
              <th class="px-2 py-2 font-medium">进度</th>
              <th class="px-2 py-2 font-medium">已获得 / 共</th>
              <th class="px-4 py-2 font-medium">最后更新</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="title in titles"
              :key="title.npCommunicationId"
              class="cursor-pointer border-t border-slate-100 hover:bg-slate-50"
              title="查这个游戏的奖杯记录"
              @click="emit('go', 'trophies', { np: title.npCommunicationId, service: title.npServiceName })"
            >
              <td class="px-4 py-1.5"><AdminCdnImage :src="title.trophyTitleIconUrl" class="size-10 rounded-md" /></td>
              <td class="px-2 py-1.5 font-medium text-slate-900">
                {{ title.trophyTitleName }}<span v-if="title.hiddenFlag" class="ml-1 text-[11px] font-normal text-amber-700">在 PSN 上隐藏</span>
              </td>
              <td class="px-2 py-1.5 font-mono text-[11.5px] text-slate-600">{{ title.npCommunicationId }}<span class="block text-slate-400">{{ title.npServiceName }} · v{{ title.trophySetVersion }}</span></td>
              <td class="px-2 py-1.5">{{ title.trophyTitlePlatform }}</td>
              <td class="px-2 py-1.5 tabular-nums">{{ title.progress }}%</td>
              <td class="px-2 py-1.5 text-[12px] whitespace-nowrap tabular-nums">
                <span v-for="c in counts(title.earnedTrophies)" :key="c.type" class="mr-2 inline-flex items-center gap-1">
                  <span class="size-2 rounded-full" :class="c.dot" />{{ c.n }}/{{ title.definedTrophies?.[c.type] ?? 0 }}
                </span>
              </td>
              <td class="px-4 py-1.5 text-[12px] whitespace-nowrap text-slate-500">{{ adminDate(title.lastUpdatedDateTime) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-2.5 text-[12px] text-slate-500">
        <span>共 {{ total }} 个游戏<template v-if="titles.length"> · 第 {{ offset + 1 }}–{{ offset + titles.length }} 个</template> · 点一行查它的奖杯记录</span>
        <span class="flex gap-2">
          <button type="button" class="admin-button" :disabled="offset === 0" @click="emit('go', 'titles', { offset: Math.max(0, offset - limit) })">上一页</button>
          <button type="button" class="admin-button" :disabled="body.nextOffset == null" @click="emit('go', 'titles', { offset: body.nextOffset })">下一页</button>
        </span>
      </div>
    </div>

    <!-- 某游戏的奖杯记录 -->
    <div v-else-if="result.endpoint === 'trophies'">
      <div class="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-[12px] text-slate-500">
        <span>{{ body.npCommunicationId }} · {{ body.npServiceName }} · v{{ body.trophySetVersion }} · {{ earnedList.length }} 个奖杯，已获得 {{ earnedCount }} · 最后更新 {{ adminDate(body.lastUpdatedDateTime) }}</span>
        <button type="button" class="admin-button" @click="emit('go', 'set', { np: body.npCommunicationId, service: body.npServiceName })">奖杯组定义（名字、说明）</button>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-[13px]">
          <thead>
            <tr class="text-left text-[12px] text-slate-500">
              <th class="px-4 py-2 font-medium">#</th>
              <th class="px-2 py-2 font-medium">类型</th>
              <th class="px-2 py-2 font-medium">获得</th>
              <th class="px-2 py-2 font-medium">进度</th>
              <th class="px-2 py-2 font-medium">获得率</th>
              <th class="px-4 py-2 font-medium">隐藏</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="trophy in earnedList" :key="trophy.trophyId" class="border-t border-slate-100">
              <td class="px-4 py-1.5 font-mono text-slate-500">{{ trophy.trophyId }}</td>
              <td class="px-2 py-1.5">
                <span class="inline-flex items-center gap-1"><span class="size-2 rounded-full" :class="TYPES[trophy.trophyType]?.dot ?? 'bg-slate-300'" />{{ TYPES[trophy.trophyType]?.label ?? trophy.trophyType }}</span>
              </td>
              <td class="px-2 py-1.5" :class="trophy.earned ? 'text-emerald-700' : 'text-slate-400'">{{ trophy.earned ? adminDate(trophy.earnedDateTime) : '未获得' }}</td>
              <td class="px-2 py-1.5 tabular-nums text-slate-600">
                <template v-if="trophy.progress != null">{{ trophy.progress }}<span v-if="trophy.progressRate != null" class="text-slate-400">（{{ trophy.progressRate }}%）</span></template>
                <template v-else>—</template>
              </td>
              <td class="px-2 py-1.5 tabular-nums text-slate-600">{{ trophy.trophyEarnedRate != null ? `${trophy.trophyEarnedRate}%` : '—' }}</td>
              <td class="px-4 py-1.5 text-slate-500">{{ trophy.trophyHidden ? '是' : '' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 奖杯组定义 -->
    <div v-else-if="result.endpoint === 'set'">
      <div class="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-[13px]">
        <AdminCdnImage :src="body.trophyTitleIconUrl" class="size-12 rounded-md" />
        <div class="min-w-0">
          <div class="font-semibold text-slate-950">{{ body.trophyTitleName }}</div>
          <div class="text-[12px] text-slate-500">
            <span class="font-mono">{{ body.npCommunicationId }}</span> · {{ body.npServiceName }} · v{{ body.trophySetVersion }} · {{ body.trophyTitlePlatform }}
            · {{ groups.length }} 个分组 · {{ definitions.length }} 个奖杯
          </div>
        </div>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-[13px]">
          <thead>
            <tr class="text-left text-[12px] text-slate-500">
              <th class="w-12 px-4 py-2" />
              <th class="px-2 py-2 font-medium">#</th>
              <th class="px-2 py-2 font-medium">类型</th>
              <th class="px-2 py-2 font-medium">名字与说明</th>
              <th class="px-4 py-2 font-medium">分组</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="trophy in definitions" :key="trophy.trophyId" class="border-t border-slate-100 align-top">
              <td class="px-4 py-1.5"><AdminCdnImage :src="trophy.trophyIconUrl" class="size-9 rounded" /></td>
              <td class="px-2 py-1.5 font-mono text-slate-500">{{ trophy.trophyId }}</td>
              <td class="px-2 py-1.5 whitespace-nowrap">
                <span class="inline-flex items-center gap-1"><span class="size-2 rounded-full" :class="TYPES[trophy.trophyType]?.dot ?? 'bg-slate-300'" />{{ TYPES[trophy.trophyType]?.label ?? trophy.trophyType }}</span>
              </td>
              <td class="px-2 py-1.5">
                <span class="font-medium text-slate-900">{{ trophy.trophyName }}</span>
                <span v-if="trophy.trophyHidden" class="ml-1 text-[11px] text-amber-700">隐藏</span>
                <span class="block text-[12px] text-slate-500">{{ trophy.trophyDetail }}</span>
              </td>
              <td class="px-4 py-1.5 text-[12px] text-slate-500">{{ groupName[trophy.trophyGroupId] ?? trophy.trophyGroupId }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <p v-else class="px-4 py-4 text-[13px] text-slate-500">没有可解析的内容，看「原始 JSON」。</p>
  </template>

  <p v-else class="px-4 py-4 text-[13px] text-slate-500">HTTP {{ result.status }}，看「原始 JSON」。</p>
</template>
