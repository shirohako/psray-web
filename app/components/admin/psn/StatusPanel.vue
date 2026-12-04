<script setup lang="ts">
import { Activity, CircleAlert, Globe, KeyRound, Pencil, RefreshCw, Trash2, Upload } from 'lucide'
import { adminDate, adminDuration, adminPsnTotals } from '~/utils/admin'
import type { AdminPsnBridgeNode } from '~/types/admin'
/**
 * One bridge beside its accounts (`/admin/psn`): where it is, the version it runs,
 * whether it is up and serving, the configuration it loaded, PSN reachability,
 * what it has handled since it started, and its actions. This machine's bridge
 * reads its configuration itself (reload); one elsewhere is sent it (push) and
 * has a token, an address that can be edited while it has no accounts, and can
 * be deleted.
 */
const props = defineProps<{
  node: AdminPsnBridgeNode
  /** The version this machine's bridge runs; a remote one that differs is flagged. */
  localVersion: string | null
  reloading: boolean
}>()
defineEmits<{ reload: []; edit: []; token: []; remove: [] }>()

const bridge = computed(() => props.node.status)
const version = computed(() => bridge.value?.version ?? props.node.snapshot.version)
const behind = computed(() => !props.node.is_local && !!version.value && !!props.localVersion && version.value !== props.localVersion)
const totals = computed(() => adminPsnTotals(bridge.value?.counters))
const waiting = computed(() => Object.values(bridge.value?.waiting ?? {}).reduce((a, b) => a + b, 0))
const openBreakers = computed(() =>
  Object.entries(bridge.value?.breakers ?? {}).filter(([, b]) => b.state !== 'closed'),
)
/** What to do about an unreachable bridge, as one string (template line breaks would put spaces into the Chinese). */
const downHint = computed(() => {
  const checked = props.node.snapshot.checked_at ? `（${adminDate(props.node.snapshot.checked_at)} 检查）` : ''
  const where = props.node.is_local
    ? '在服务器上看 systemctl status playstation-bridge。'
    : '在那台机器上看 systemctl status playstation-bridge、反向代理和证书。'
  return `账号显示的是上一次的快照${checked}，请求暂时都去别的 bridge。${where}`
})
const TAG = 'inline-flex items-center gap-1 rounded px-1.5 py-px text-[11px] font-medium ring-1 ring-inset'
const GOOD = 'bg-emerald-50 text-emerald-700 ring-emerald-200'
const BAD = 'bg-red-50 text-red-700 ring-red-200'
const WARN = 'bg-amber-50 text-amber-700 ring-amber-200'
const MUTED = 'bg-slate-100 text-slate-600 ring-slate-200'
</script>
<template>
  <section class="admin-panel">
    <header class="admin-panel-head flex items-center justify-between gap-2">
      <h2 class="admin-panel-title truncate">{{ node.name }}</h2>
      <span v-if="version" :class="[TAG, behind ? WARN : MUTED]" :title="behind ? `本机运行 v${localVersion}，这台需要手动更新` : undefined">
        v{{ version }}{{ behind ? ' · 与本机不同' : '' }}
      </span>
    </header>
    <div class="space-y-4 p-4">
      <p class="break-all text-xs text-slate-500">
        <template v-if="node.is_local">本机 · 地址来自 <code class="font-mono">PSN_API_URL</code></template>
        <span v-else class="font-mono">{{ node.url }}</span>
      </p>

      <p v-if="!node.is_enabled" class="flex items-start gap-1.5 text-xs leading-relaxed text-slate-500">
        <span :class="[TAG, MUTED]">已停用</span>不分请求、不推配置、不检查。
      </p>

      <div v-if="!bridge || !bridge.reachable" class="space-y-2">
        <span :class="[TAG, BAD]"><LucideIcon :icon="CircleAlert" class="size-3" />连不上</span>
        <p v-if="bridge?.error" class="break-all text-xs leading-relaxed text-slate-500">{{ bridge.error }}</p>
        <p class="text-xs leading-relaxed text-slate-500">{{ downHint }}</p>
      </div>
      <template v-else>
        <div class="flex flex-wrap gap-1.5">
          <span :class="[TAG, GOOD]"><LucideIcon :icon="Activity" class="size-3" />在运行</span>
          <span :class="[TAG, bridge.ready ? GOOD : BAD]">{{ bridge.ready ? '有可用账号' : '没有可用账号' }}</span>
          <span :class="[TAG, bridge.upstream_healthy ? MUTED : BAD]"><LucideIcon :icon="Globe" class="size-3" />{{ bridge.upstream_healthy ? 'PSN 正常' : 'PSN 已熔断' }}</span>
          <span :class="[TAG, bridge.config?.in_sync ? MUTED : WARN]" :title="bridge.config?.in_sync ? undefined : '有一次重新加载或推送没送到；定时检查每分钟补发，也可以点下面的按钮'">
            {{ bridge.config?.in_sync ? '配置已同步' : '配置不是最新' }}
          </span>
          <span v-if="node.marked_down" :class="[TAG, WARN]" title="刚出过整体性错误，请求暂时先去别的 bridge；恢复后定时检查会清掉">暂时不分请求</span>
          <span v-if="node.token_fingerprint" :class="[TAG, MUTED]" title="令牌的指纹；令牌本身只在添加和重新生成时显示一次">
            <LucideIcon :icon="KeyRound" class="size-3" /><span class="font-mono">{{ node.token_fingerprint }}</span>
          </span>
        </div>
        <p v-if="bridge.config?.last_error" class="text-xs text-red-700">读取配置失败：{{ bridge.config.last_error }}</p>
        <dl class="grid grid-cols-3 gap-3">
          <div>
            <dt class="text-[11px] text-slate-400">请求</dt>
            <dd class="text-base font-semibold tabular-nums text-slate-900">{{ totals.requests.toLocaleString() }}</dd>
          </div>
          <div>
            <dt class="text-[11px] text-slate-400">失败（429 / 5xx）</dt>
            <dd class="text-base font-semibold tabular-nums" :class="totals.failed ? 'text-amber-700' : 'text-slate-900'">{{ totals.failed.toLocaleString() }}</dd>
          </div>
          <div>
            <dt class="text-[11px] text-slate-400">限流拒绝</dt>
            <dd class="text-base font-semibold tabular-nums text-slate-900">{{ totals.rateLimited.toLocaleString() }}</dd>
          </div>
          <div>
            <dt class="text-[11px] text-slate-400">排队中</dt>
            <dd class="text-base font-semibold tabular-nums text-slate-900">{{ waiting }}</dd>
          </div>
          <div class="col-span-2">
            <dt class="text-[11px] text-slate-400">熔断</dt>
            <dd class="text-sm font-semibold" :class="openBreakers.length ? 'text-red-700' : 'text-emerald-700'">
              {{ openBreakers.length ? openBreakers.map(([host]) => host).join('、') : '无' }}
            </dd>
          </div>
        </dl>
        <p class="text-[11px] leading-relaxed text-slate-400">
          {{ `计数从 ${adminDate(bridge.started_at)} 启动时算起（已运行 ${adminDuration((bridge.uptime_seconds ?? 0) * 1000)}）。${node.is_local ? '配置由它自己读取。' : '配置由站点推送。'}` }}
        </p>
      </template>

      <div class="space-y-1.5">
        <button type="button" class="admin-button w-full" :disabled="reloading || !node.is_enabled" @click="$emit('reload')">
          <LucideIcon :icon="node.is_local ? RefreshCw : Upload" class="size-3.5" :class="reloading ? 'animate-spin' : ''" />
          {{ node.is_local ? '通知 bridge 重新加载' : '推送当前配置' }}
        </button>
        <button type="button" class="admin-button w-full" @click="$emit('edit')">
          <LucideIcon :icon="Pencil" class="size-3.5" />{{ node.is_local ? '改名 / 停用' : '编辑名称 / 地址' }}
        </button>
        <template v-if="!node.is_local">
          <button type="button" class="admin-button w-full" @click="$emit('token')">
            <LucideIcon :icon="KeyRound" class="size-3.5" />重新生成令牌
          </button>
          <button
            type="button"
            class="admin-button admin-danger w-full"
            :disabled="node.account_count > 0"
            :title="node.account_count > 0 ? '还有账号，请先删除或换到别的 bridge' : undefined"
            @click="$emit('remove')"
          >
            <LucideIcon :icon="Trash2" class="size-3.5" />删除这个 bridge
          </button>
        </template>
      </div>
    </div>
  </section>
</template>
