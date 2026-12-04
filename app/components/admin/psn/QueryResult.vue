<script setup lang="ts">
import type { AdminPsnQueryEndpoint, AdminPsnQueryResult } from '~/types/admin'
import { adminDate, adminDuration } from '~/utils/admin'
/**
 * The "结果" tab of the PSN query page: one Sony endpoint's raw answer laid out
 * (search hits, a profile, a game list, earned trophies, trophy groups or definitions),
 * or the bridge's error envelope. Links ask the page to call the next endpoint (`go`):
 * a search hit opens identity, a game opens earnedTrophies, and so on.
 */
type Key = AdminPsnQueryEndpoint['key']
const props = defineProps<{ result: AdminPsnQueryResult }>()
const emit = defineEmits<{ go: [key: Key, params: Record<string, string | number>] }>()
const go = (key: Key, params: Record<string, string | number>) => emit('go', key, params)

const TYPES: Record<string, { label: string; dot: string }> = {
  platinum: { label: 'platinum', dot: 'bg-sky-500' },
  gold: { label: 'gold', dot: 'bg-amber-500' },
  silver: { label: 'silver', dot: 'bg-slate-400' },
  bronze: { label: 'bronze', dot: 'bg-orange-700' },
}
const ORDER = ['platinum', 'gold', 'silver', 'bronze']
function counts(earned: Record<string, number> | undefined) {
  return ORDER.map((type) => ({ type, ...TYPES[type]!, n: Number(earned?.[type] ?? 0) }))
}

const body = computed<Record<string, any>>(() => props.result.body ?? {})
const query = computed(() => props.result.query)
const failure = computed(() => body.value.error ?? null)
const ok = computed(() => props.result.status !== null && props.result.status < 400 && !failure.value)
const accountId = computed(() => String(query.value.accountId ?? ''))
const np = computed(() => String(query.value.npCommunicationId ?? body.value.npCommunicationId ?? ''))
const service = computed(() => String(query.value.npServiceName ?? body.value.npServiceName ?? ''))

function avatarOf(list: unknown): string | null {
  if (!Array.isArray(list)) return null
  const pick = (size: string) => list.find((a: any) => a?.size === size)
  const best = pick('l') ?? pick('xl') ?? pick('m') ?? list[0]
  return (best?.avatarUrl ?? best?.url ?? null) as string | null
}

// ── search ──
const hits = computed<Record<string, any>[]>(() =>
  (Array.isArray(body.value.domainResponses) ? body.value.domainResponses : [])
    .flatMap((domain: any) => (Array.isArray(domain?.results) ? domain.results : []))
    .map((hit: any) => hit?.socialMetadata)
    .filter(Boolean),
)

// ── profile（profile2）/ legacyRegion / identity：同一种「一个人」的版式 ──
interface Person {
  onlineId: string | null
  accountId: string | null
  avatar: string | null
  level: number | null
  progress: number | null
  earned: Record<string, number> | null
  plus: boolean | null
  verified: boolean | null
  aboutMe: string | null
  languages: string[]
  region: string | null
  npId: string | null
}
const person = computed<Person | null>(() => {
  const key = props.result.endpoint
  if (key === 'profile') {
    const p = body.value.profile ?? {}
    return {
      onlineId: p.onlineId ?? null,
      accountId: p.accountId ?? null,
      avatar: avatarOf(p.avatarUrls),
      level: p.trophySummary?.level ?? null,
      progress: p.trophySummary?.progress ?? null,
      earned: p.trophySummary?.earnedTrophies ?? null,
      plus: p.plus === undefined ? null : Boolean(p.plus),
      verified: p.isOfficiallyVerified ?? null,
      aboutMe: p.aboutMe ?? null,
      languages: p.languagesUsed ?? [],
      region: null,
      npId: p.npId ?? null,
    }
  }
  if (key === 'legacyRegion') {
    const p = body.value.profile ?? body.value
    return {
      onlineId: p.onlineId ?? null,
      accountId: p.accountId ?? null,
      avatar: p.avatarUrl ?? avatarOf(p.avatarUrls),
      level: null,
      progress: null,
      earned: null,
      plus: p.plus === undefined ? null : Boolean(p.plus),
      verified: null,
      aboutMe: p.aboutMe ?? null,
      languages: p.languagesUsed ?? [],
      region: p.region ?? null,
      npId: p.npId ?? null,
    }
  }
  if (key === 'identity') {
    const p = body.value
    return {
      onlineId: p.onlineId ?? null,
      accountId: accountId.value || null,
      avatar: avatarOf(p.avatars),
      level: null,
      progress: null,
      earned: null,
      plus: p.isPlus ?? null,
      verified: p.isOfficiallyVerified ?? null,
      aboutMe: p.aboutMe ?? null,
      languages: p.languages ?? [],
      region: null,
      npId: null,
    }
  }
  return null
})
const yesNo = (value: boolean | null) => (value === null ? '—' : value ? 'true' : 'false')

// ── trophyTitles ──
const titles = computed<Record<string, any>[]>(() => (Array.isArray(body.value.trophyTitles) ? body.value.trophyTitles : []))
const offset = computed(() => Number(query.value.offset ?? 0))
const limit = computed(() => Number(query.value.limit ?? 100))

// ── earnedTrophies / titleTrophies / trophyGroups ──
const trophies = computed<Record<string, any>[]>(() => (Array.isArray(body.value.trophies) ? body.value.trophies : []))
const earnedCount = computed(() => trophies.value.filter((t) => t.earned).length)
const groups = computed<Record<string, any>[]>(() => (Array.isArray(body.value.trophyGroups) ? body.value.trophyGroups : []))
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
      Sony：{{ failure.upstream.endpoint }} · HTTP {{ failure.upstream.status ?? '—' }}
      <template v-if="failure.upstream.code"> · <span class="font-mono">{{ failure.upstream.code }}</span></template>
      <template v-if="failure.upstream.message"> · {{ failure.upstream.message }}</template>
    </p>
    <p v-else class="text-slate-500">没有向 Sony 发请求就被 bridge 拒绝了（排不上队、没有可用账号、熔断……）。</p>
  </div>

  <template v-else-if="ok">
    <!-- search -->
    <div v-if="result.endpoint === 'search'">
      <p v-if="!hits.length" class="px-4 py-4 text-[13px] text-slate-500">没有结果。</p>
      <div v-else class="overflow-x-auto">
        <table class="w-full text-[13px]">
          <thead>
            <tr class="text-left font-mono text-[12px] whitespace-nowrap text-slate-500">
              <th class="w-12 px-4 py-2" />
              <th class="px-2 py-2 font-medium">onlineId</th>
              <th class="px-2 py-2 font-medium">accountId</th>
              <th class="px-2 py-2 font-medium">country</th>
              <th class="px-2 py-2 font-medium">isPsPlus</th>
              <th class="px-4 py-2" />
            </tr>
          </thead>
          <tbody>
            <tr v-for="hit in hits" :key="hit.accountId" class="border-t border-slate-100">
              <td class="px-4 py-1.5"><AdminCdnImage :src="hit.avatarUrl" class="size-8 rounded-full" /></td>
              <td class="px-2 py-1.5 font-medium text-slate-900">{{ hit.onlineId }}</td>
              <td class="px-2 py-1.5 font-mono text-slate-600">{{ hit.accountId }}</td>
              <td class="px-2 py-1.5">{{ hit.country ?? '—' }}</td>
              <td class="px-2 py-1.5 font-mono text-slate-500">{{ hit.isPsPlus ?? '—' }}</td>
              <td class="px-4 py-1.5 text-right whitespace-nowrap">
                <span class="inline-flex gap-1.5">
                  <button type="button" class="admin-button font-mono" @click="go('identity', { accountId: hit.accountId })">identity</button>
                  <button type="button" class="admin-button font-mono" @click="go('trophySummary', { accountId: hit.accountId })">trophySummary</button>
                  <button type="button" class="admin-button font-mono" @click="go('trophyTitles', { accountId: hit.accountId, offset: 0 })">trophyTitles</button>
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- profile / legacyRegion / identity -->
    <div v-else-if="person" class="flex flex-wrap gap-4 px-4 py-4">
      <img v-if="person.avatar" :src="person.avatar" alt="" referrerpolicy="no-referrer" class="size-16 shrink-0 rounded-full bg-slate-100 object-cover" />
      <div class="min-w-0 flex-1 space-y-2 text-[13px]">
        <div class="text-base font-semibold text-slate-950">{{ person.onlineId ?? '—' }}</div>
        <dl class="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-4 gap-y-1">
          <dt class="font-mono text-slate-500">accountId</dt>
          <dd class="font-mono">{{ person.accountId ?? '—' }}</dd>
          <template v-if="result.endpoint === 'profile'">
            <dt class="font-mono text-slate-500">trophySummary</dt>
            <dd v-if="person.level === 0" class="text-amber-700">level 0（奖杯不公开）</dd>
            <dd v-else class="flex flex-wrap items-center gap-x-3">
              <span>level <b>{{ person.level ?? '—' }}</b>（{{ person.progress ?? 0 }}%）</span>
              <span v-for="c in counts(person.earned ?? undefined)" :key="c.type" class="inline-flex items-center gap-1 tabular-nums">
                <span class="size-2 rounded-full" :class="c.dot" />{{ c.label }} {{ c.n }}
              </span>
            </dd>
          </template>
          <template v-if="result.endpoint === 'legacyRegion'">
            <dt class="font-mono text-slate-500">region</dt>
            <dd class="font-mono">{{ person.region ?? '—' }}</dd>
          </template>
          <dt class="font-mono text-slate-500">plus</dt>
          <dd class="font-mono">{{ yesNo(person.plus) }}</dd>
          <template v-if="person.verified !== null">
            <dt class="font-mono text-slate-500">isOfficiallyVerified</dt>
            <dd class="font-mono">{{ yesNo(person.verified) }}</dd>
          </template>
          <template v-if="person.aboutMe">
            <dt class="font-mono text-slate-500">aboutMe</dt>
            <dd class="whitespace-pre-line">{{ person.aboutMe }}</dd>
          </template>
          <template v-if="person.languages.length">
            <dt class="font-mono text-slate-500">languages</dt>
            <dd class="font-mono">{{ person.languages.join(', ') }}</dd>
          </template>
          <template v-if="person.npId">
            <dt class="font-mono text-slate-500">npId</dt>
            <dd class="font-mono text-slate-500">{{ person.npId }}</dd>
          </template>
        </dl>
        <div v-if="person.accountId" class="flex flex-wrap gap-2 pt-1">
          <button v-if="result.endpoint !== 'identity'" type="button" class="admin-button font-mono" @click="go('identity', { accountId: person.accountId })">identity</button>
          <button type="button" class="admin-button font-mono" @click="go('trophySummary', { accountId: person.accountId })">trophySummary</button>
          <button type="button" class="admin-button font-mono" @click="go('trophyTitles', { accountId: person.accountId, offset: 0 })">trophyTitles</button>
        </div>
      </div>
    </div>

    <!-- trophySummary -->
    <div v-else-if="result.endpoint === 'trophySummary'" class="space-y-3 px-4 py-4 text-[13px]">
      <p class="flex flex-wrap items-center gap-x-3">
        <span>trophyLevel <b>{{ body.trophyLevel ?? '—' }}</b></span>
        <span>progress {{ body.progress ?? '—' }}%</span>
        <span v-if="body.tier != null">tier {{ body.tier }}</span>
        <span v-for="c in counts(body.earnedTrophies)" :key="c.type" class="inline-flex items-center gap-1 tabular-nums">
          <span class="size-2 rounded-full" :class="c.dot" />{{ c.label }} {{ c.n }}
        </span>
      </p>
      <div class="flex gap-2">
        <button type="button" class="admin-button font-mono" @click="go('identity', { accountId })">identity</button>
        <button type="button" class="admin-button font-mono" @click="go('trophyTitles', { accountId, offset: 0 })">trophyTitles</button>
      </div>
    </div>

    <!-- trophyTitles -->
    <div v-else-if="result.endpoint === 'trophyTitles'">
      <div class="overflow-x-auto">
        <table class="w-full text-[13px]">
          <thead>
            <tr class="text-left font-mono text-[12px] whitespace-nowrap text-slate-500">
              <th class="w-14 px-4 py-2" />
              <th class="px-2 py-2 font-medium">trophyTitleName</th>
              <th class="px-2 py-2 font-medium">npCommunicationId</th>
              <th class="px-2 py-2 font-medium">platform</th>
              <th class="px-2 py-2 font-medium">progress</th>
              <th class="px-2 py-2 font-medium">earned / defined</th>
              <th class="px-4 py-2 font-medium">lastUpdatedDateTime</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="title in titles"
              :key="title.npCommunicationId"
              class="cursor-pointer border-t border-slate-100 hover:bg-slate-50"
              title="earnedTrophies"
              @click="go('earnedTrophies', { accountId, npCommunicationId: title.npCommunicationId, npServiceName: title.npServiceName })"
            >
              <td class="px-4 py-1.5"><AdminCdnImage :src="title.trophyTitleIconUrl" class="size-10 rounded-md" /></td>
              <td class="px-2 py-1.5 font-medium text-slate-900">
                {{ title.trophyTitleName }}<span v-if="title.hiddenFlag" class="ml-1 font-mono text-[11px] font-normal text-amber-700">hiddenFlag</span>
              </td>
              <td class="px-2 py-1.5 font-mono text-[11.5px] text-slate-600">{{ title.npCommunicationId }}<span class="block text-slate-400">{{ title.npServiceName }} · {{ title.trophySetVersion }}</span></td>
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
        <span class="font-mono">totalItemCount {{ body.totalItemCount ?? '—' }}<template v-if="titles.length"> · {{ offset + 1 }}–{{ offset + titles.length }}</template></span>
        <span class="flex gap-2">
          <button type="button" class="admin-button" :disabled="offset === 0" @click="go('trophyTitles', { accountId, offset: Math.max(0, offset - limit) })">上一页</button>
          <button type="button" class="admin-button" :disabled="body.nextOffset == null" @click="go('trophyTitles', { accountId, offset: body.nextOffset })">下一页</button>
        </span>
      </div>
    </div>

    <!-- earnedTrophies -->
    <div v-else-if="result.endpoint === 'earnedTrophies'">
      <div class="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 font-mono text-[12px] text-slate-500">
        <span>{{ np }} · {{ service }} · {{ body.trophySetVersion }} · totalItemCount {{ body.totalItemCount ?? trophies.length }} · earned {{ earnedCount }} · {{ adminDate(body.lastUpdatedDateTime) }}</span>
        <span class="flex gap-2">
          <button type="button" class="admin-button" @click="go('titleTrophies', { npCommunicationId: np, npServiceName: service, offset: 0 })">titleTrophies</button>
          <button type="button" class="admin-button" @click="go('trophyGroups', { npCommunicationId: np, npServiceName: service })">trophyGroups</button>
        </span>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-[13px]">
          <thead>
            <tr class="text-left font-mono text-[12px] whitespace-nowrap text-slate-500">
              <th class="px-4 py-2 font-medium">trophyId</th>
              <th class="px-2 py-2 font-medium">trophyType</th>
              <th class="px-2 py-2 font-medium">earnedDateTime</th>
              <th class="px-2 py-2 font-medium">progress</th>
              <th class="px-2 py-2 font-medium">trophyEarnedRate</th>
              <th class="px-4 py-2 font-medium">trophyHidden</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="trophy in trophies" :key="trophy.trophyId" class="border-t border-slate-100">
              <td class="px-4 py-1.5 font-mono text-slate-500">{{ trophy.trophyId }}</td>
              <td class="px-2 py-1.5">
                <span class="inline-flex items-center gap-1 font-mono"><span class="size-2 rounded-full" :class="TYPES[trophy.trophyType]?.dot ?? 'bg-slate-300'" />{{ trophy.trophyType }}</span>
              </td>
              <td class="px-2 py-1.5" :class="trophy.earned ? 'text-emerald-700' : 'text-slate-400'">{{ trophy.earned ? adminDate(trophy.earnedDateTime) : 'earned: false' }}</td>
              <td class="px-2 py-1.5 tabular-nums text-slate-600">
                <template v-if="trophy.progress != null">{{ trophy.progress }}<span v-if="trophy.progressRate != null" class="text-slate-400">（{{ trophy.progressRate }}%）</span></template>
                <template v-else>—</template>
              </td>
              <td class="px-2 py-1.5 tabular-nums text-slate-600">{{ trophy.trophyEarnedRate != null ? `${trophy.trophyEarnedRate}%` : '—' }}</td>
              <td class="px-4 py-1.5 font-mono text-slate-500">{{ trophy.trophyHidden ? 'true' : '' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- trophyGroups -->
    <div v-else-if="result.endpoint === 'trophyGroups'">
      <div class="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-[13px]">
        <AdminCdnImage :src="body.trophyTitleIconUrl" class="size-12 rounded-md" />
        <div class="min-w-0 flex-1">
          <div class="font-semibold text-slate-950">{{ body.trophyTitleName }}</div>
          <div class="font-mono text-[12px] text-slate-500">
            {{ body.npCommunicationId }} · {{ body.npServiceName }} · {{ body.trophySetVersion }} · {{ body.trophyTitlePlatform }}
          </div>
        </div>
        <button type="button" class="admin-button font-mono" @click="go('titleTrophies', { npCommunicationId: np, npServiceName: service, offset: 0 })">titleTrophies</button>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-[13px]">
          <thead>
            <tr class="text-left font-mono text-[12px] whitespace-nowrap text-slate-500">
              <th class="w-12 px-4 py-2" />
              <th class="px-2 py-2 font-medium">trophyGroupId</th>
              <th class="px-2 py-2 font-medium">trophyGroupName</th>
              <th class="px-4 py-2 font-medium">definedTrophies</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="group in groups" :key="group.trophyGroupId" class="border-t border-slate-100">
              <td class="px-4 py-1.5"><AdminCdnImage :src="group.trophyGroupIconUrl" class="size-9 rounded" /></td>
              <td class="px-2 py-1.5 font-mono text-slate-500">{{ group.trophyGroupId }}</td>
              <td class="px-2 py-1.5 text-slate-900">{{ group.trophyGroupName }}</td>
              <td class="px-4 py-1.5 text-[12px] whitespace-nowrap tabular-nums">
                <span v-for="c in counts(group.definedTrophies)" :key="c.type" class="mr-2 inline-flex items-center gap-1">
                  <span class="size-2 rounded-full" :class="c.dot" />{{ c.n }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- titleTrophies -->
    <div v-else-if="result.endpoint === 'titleTrophies'">
      <div class="overflow-x-auto">
        <table class="w-full text-[13px]">
          <thead>
            <tr class="text-left font-mono text-[12px] whitespace-nowrap text-slate-500">
              <th class="w-12 px-4 py-2" />
              <th class="px-2 py-2 font-medium">trophyId</th>
              <th class="px-2 py-2 font-medium">trophyType</th>
              <th class="px-2 py-2 font-medium">trophyName / trophyDetail</th>
              <th class="px-4 py-2 font-medium">trophyGroupId</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="trophy in trophies" :key="trophy.trophyId" class="border-t border-slate-100 align-top">
              <td class="px-4 py-1.5"><AdminCdnImage :src="trophy.trophyIconUrl" class="size-9 rounded" /></td>
              <td class="px-2 py-1.5 font-mono text-slate-500">{{ trophy.trophyId }}</td>
              <td class="px-2 py-1.5 whitespace-nowrap">
                <span class="inline-flex items-center gap-1 font-mono"><span class="size-2 rounded-full" :class="TYPES[trophy.trophyType]?.dot ?? 'bg-slate-300'" />{{ trophy.trophyType }}</span>
              </td>
              <td class="px-2 py-1.5">
                <span class="font-medium text-slate-900">{{ trophy.trophyName }}</span>
                <span v-if="trophy.trophyHidden" class="ml-1 font-mono text-[11px] text-amber-700">trophyHidden</span>
                <span class="block text-[12px] text-slate-500">{{ trophy.trophyDetail }}</span>
              </td>
              <td class="px-4 py-1.5 font-mono text-[12px] text-slate-500">{{ trophy.trophyGroupId }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-2.5 font-mono text-[12px] text-slate-500">
        <span>totalItemCount {{ body.totalItemCount ?? trophies.length }}<template v-if="body.nextOffset != null"> · nextOffset {{ body.nextOffset }}</template></span>
        <button
          v-if="body.nextOffset != null"
          type="button"
          class="admin-button"
          @click="go('titleTrophies', { npCommunicationId: np, npServiceName: service, offset: body.nextOffset })"
        >下一页</button>
      </div>
    </div>

    <p v-else class="px-4 py-4 text-[13px] text-slate-500">没有可解析的内容，看「原始 JSON」。</p>
  </template>

  <p v-else class="px-4 py-4 text-[13px] text-slate-500">HTTP {{ result.status }}，看「原始 JSON」。</p>
</template>
