<script setup lang="ts">
import { Plug, Plus, Server } from 'lucide'
import type { AdminPsnAccount, AdminPsnBridgeNode, AdminPsnBridgeSaved, AdminPsnOverview, AdminPsnReload, AdminPsnSaved } from '~/types/admin'
/**
 * "PSN 连接": the bridges the site reaches PSN through (this machine's, and any
 * deployed elsewhere) and the service accounts each signs in with (npsso). npsso
 * expires roughly every two months and is replaced here; its bridge picks the
 * change up at once. API: docs/api/admin/psn.
 *
 * With one bridge the page is that bridge. With several, tabs switch between
 * "全部" (a card per bridge, every account, every error) and one bridge (its
 * accounts beside its state and actions, its errors). The tab is in the URL.
 */
definePageMeta({ layout: 'admin', auth: { roles: 'admin' } })
const api = useAdminApi()
const route = useRoute()
const router = useRouter()

const data = ref<AdminPsnOverview | null>(null),
  error = ref<any>(null),
  busy = ref(false),
  actionError = ref<any>(null),
  busyId = ref<number | null>(null),
  reloading = ref(false),
  notice = ref('')

async function refresh() {
  busy.value = true
  error.value = null
  try {
    data.value = await api.get<AdminPsnOverview>('/psn')
  } catch (e) {
    error.value = e
  } finally {
    busy.value = false
  }
}
onMounted(refresh)

/** The header's refresh button also reloads the error chart and list (account actions don't need to). */
const errorsKey = ref(0)
function refreshAll() {
  errorsKey.value += 1
  void refresh()
}

// ── Bridges and the tab ──────────────────────────────────────────────────────
const bridges = computed<AdminPsnBridgeNode[]>(() => data.value?.bridges ?? [])
const multi = computed(() => bridges.value.length > 1)
const local = computed(() => bridges.value.find((b) => b.is_local) ?? null)
const localVersion = computed(() => local.value?.status?.version ?? local.value?.snapshot.version ?? null)

const tab = computed<'all' | number>({
  get() {
    if (!multi.value) return local.value?.id ?? bridges.value[0]?.id ?? 'all'
    const id = Number(route.query.bridge)
    return bridges.value.some((b) => b.id === id) ? id : 'all'
  },
  set(value) {
    void router.replace({ query: { ...route.query, bridge: value === 'all' ? undefined : String(value) } })
  },
})
const current = computed(() => (tab.value === 'all' ? null : bridges.value.find((b) => b.id === tab.value) ?? null))
const shownAccounts = computed(() =>
  current.value ? (data.value?.accounts ?? []).filter((a) => a.psn_bridge_id === current.value!.id) : (data.value?.accounts ?? []),
)

// ── Accounts: add / replace npsso / verify / enable / delete ─────────────────
const dialogOpen = ref(false),
  dialogAccount = ref<AdminPsnAccount | null>(null)
function openDialog(account: AdminPsnAccount | null) {
  dialogAccount.value = account
  dialogOpen.value = true
}
function afterSave(result: AdminPsnSaved) {
  notice.value = result.bridge_reloaded ? '' : '已保存，但 bridge 当时不可达；定时检查会在一分钟内补发。'
  refresh()
}

async function run(account: AdminPsnAccount, action: () => Promise<unknown>) {
  busyId.value = account.id
  actionError.value = null
  try {
    await action()
    await refresh()
  } catch (e) {
    actionError.value = e
  } finally {
    busyId.value = null
  }
}
const verify = (account: AdminPsnAccount) =>
  run(account, () => api.write(`/psn/accounts/${account.id}/verify`, {}))
const toggle = (account: AdminPsnAccount) =>
  run(account, () => api.write(`/psn/accounts/${account.id}`, { is_enabled: !account.is_enabled }, 'patch'))

const removing = ref<AdminPsnAccount | null>(null)
const removeOpen = computed({
  get: () => removing.value !== null,
  set: (v: boolean) => { if (!v) removing.value = null },
})
async function confirmRemove() {
  const account = removing.value
  if (!account) return
  removing.value = null
  await run(account, () => api.remove(`/psn/accounts/${account.id}`))
}

// ── Bridge actions: reload or push, add / edit, token, delete ────────────────
async function reload(node: AdminPsnBridgeNode) {
  reloading.value = true
  actionError.value = null
  try {
    const result = await api.write<AdminPsnReload>('/psn/reload', { bridge_id: node.id })
    notice.value = result.bridge_reloaded ? '' : `bridge「${node.name}」不可达，没有拿到配置。`
    await refresh()
  } catch (e) {
    actionError.value = e
  } finally {
    reloading.value = false
  }
}

const bridgeDialogOpen = ref(false),
  bridgeDialogNode = ref<AdminPsnBridgeNode | null>(null)
function openBridgeDialog(node: AdminPsnBridgeNode | null) {
  bridgeDialogNode.value = node
  bridgeDialogOpen.value = true
}

const tokenOpen = ref(false),
  token = ref<{ name: string; value: string; regenerated: boolean } | null>(null)
watch(tokenOpen, (open) => { if (!open) token.value = null })
function showToken(name: string, value: string | undefined, regenerated: boolean) {
  if (!value) return
  token.value = { name, value, regenerated }
  tokenOpen.value = true
}
async function afterBridgeSave(result: AdminPsnBridgeSaved) {
  if (result.token) {
    showToken(result.bridge.name, result.token, false)
    await refresh()
    tab.value = result.bridge.id
  } else {
    await refresh()
  }
}

const regenerating = ref<AdminPsnBridgeNode | null>(null)
const regenerateOpen = computed({
  get: () => regenerating.value !== null,
  set: (v: boolean) => { if (!v) regenerating.value = null },
})
async function confirmRegenerate() {
  const node = regenerating.value
  if (!node) return
  regenerating.value = null
  actionError.value = null
  try {
    const result = await api.write<AdminPsnBridgeSaved>(`/psn/bridges/${node.id}/token`, {})
    showToken(node.name, result.token, true)
    await refresh()
  } catch (e) {
    actionError.value = e
  }
}

const deletingBridge = ref<AdminPsnBridgeNode | null>(null)
const deleteBridgeOpen = computed({
  get: () => deletingBridge.value !== null,
  set: (v: boolean) => { if (!v) deletingBridge.value = null },
})
async function confirmDeleteBridge() {
  const node = deletingBridge.value
  if (!node) return
  deletingBridge.value = null
  actionError.value = null
  try {
    await api.remove(`/psn/bridges/${node.id}`)
    tab.value = 'all'
    await refresh()
  } catch (e) {
    actionError.value = e
  }
}
</script>
<template>
  <AdminPageHeader
    :icon="Plug"
    title="PSN 连接"
    description="站点经 bridge 访问 PSN，每个 bridge 用自己的 PSN 账号。npsso 大约两个月失效，在这里更换，bridge 立刻改用新的；请求按各 bridge 的账号数分摊，限流等参数在系统设置的「PSN 访问」。"
  >
    <AdminRefresh :busy="busy" @click="refreshAll" />
    <button type="button" class="admin-button" @click="openBridgeDialog(null)">
      <LucideIcon :icon="Server" class="size-3.5" />添加 bridge
    </button>
    <button type="button" class="admin-button admin-primary" @click="openDialog(null)">
      <LucideIcon :icon="Plus" class="size-3.5" />添加账号
    </button>
  </AdminPageHeader>
  <AdminError :error="error" />
  <AdminError :error="actionError" />
  <p v-if="notice" class="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">{{ notice }}</p>

  <div v-if="!data && busy" class="admin-panel space-y-3 p-4" aria-busy="true">
    <div v-for="i in 3" :key="i" class="h-9 animate-pulse rounded-md bg-slate-100" />
  </div>
  <template v-else-if="data">
    <AdminPsnBridgeTabs v-if="multi" v-model="tab" :bridges="bridges" class="mb-4" @add="openBridgeDialog(null)" />

    <!-- One bridge: its accounts beside its state, the layout from before there were several. -->
    <div v-if="current" class="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <section class="admin-panel min-w-0 overflow-hidden">
        <header class="admin-panel-head flex items-center justify-between gap-2">
          <h2 class="admin-panel-title">{{ multi ? `${current.name} 的服务账号` : '服务账号' }}</h2>
          <button v-if="multi" type="button" class="admin-button" @click="openDialog(null)">
            <LucideIcon :icon="Plus" class="size-3.5" />添加账号到 {{ current.name }}
          </button>
        </header>
        <AdminPsnAccountsTable
          :accounts="shownAccounts"
          :busy-id="busyId"
          @replace="openDialog"
          @verify="verify"
          @toggle="toggle"
          @remove="removing = $event"
        />
      </section>
      <AdminPsnStatusPanel
        :node="current"
        :local-version="localVersion"
        :reloading="reloading"
        @reload="reload(current)"
        @edit="openBridgeDialog(current)"
        @token="regenerating = current"
        @remove="deletingBridge = current"
      />
    </div>

    <!-- 全部: a card per bridge on the page background, then every account. -->
    <div v-else class="space-y-4">
      <AdminPsnBridgeCards :bridges="bridges" :local-version="localVersion" @select="tab = $event" />
      <section class="admin-panel overflow-hidden">
        <header class="admin-panel-head flex items-center justify-between gap-2">
          <h2 class="admin-panel-title">全部服务账号</h2>
          <span class="text-[11px] text-slate-400">账号的 bridge 只能在添加账号或更换 npsso 时选</span>
        </header>
        <AdminPsnAccountsTable
          :accounts="shownAccounts"
          :busy-id="busyId"
          show-bridge
          @replace="openDialog"
          @verify="verify"
          @toggle="toggle"
          @remove="removing = $event"
        />
      </section>
    </div>
  </template>

  <!-- Full width: the chart wants the room. Its data comes from the database, so it shows even when a bridge is down. -->
  <AdminPsnErrorLog
    v-if="data || !busy"
    :refresh-key="errorsKey"
    :bridge-id="multi && current ? current.id : null"
    :bridges="bridges"
    class="mt-4"
  />

  <AdminPsnAccountDialog
    v-model:open="dialogOpen"
    :account="dialogAccount"
    :bridges="bridges"
    :default-bridge-id="current?.id ?? local?.id ?? null"
    @saved="afterSave"
  />
  <AdminPsnBridgeDialog v-model:open="bridgeDialogOpen" :bridge="bridgeDialogNode" @saved="afterBridgeSave" />
  <AdminPsnTokenDialog
    v-if="token"
    v-model:open="tokenOpen"
    :name="token.name"
    :token="token.value"
    :regenerated="token.regenerated"
  />

  <Dialog v-model:open="removeOpen" size="md">
    <template #title>删除 PSN 账号</template>
    <p class="p-5 text-[13px] leading-relaxed text-slate-600">
      删除「{{ removing?.label }}」后它的 bridge 不再使用它，缓存的会话一并丢弃。其他账号照常工作。
    </p>
    <template #footer>
      <div class="flex justify-end gap-2">
        <button type="button" class="admin-button" @click="removing = null">取消</button>
        <button type="button" class="admin-button admin-danger" @click="confirmRemove">删除</button>
      </div>
    </template>
  </Dialog>

  <Dialog v-model:open="regenerateOpen" size="md">
    <template #title>重新生成令牌</template>
    <p class="p-5 text-[13px] leading-relaxed text-slate-600">
      「{{ regenerating?.name }}」的旧令牌会立即作废。那台机器更新 <code class="font-mono">PSN_BRIDGE_TOKEN</code> 并重启之前，
      发给它的请求都会被拒绝，请求暂时都去别的 bridge。
    </p>
    <template #footer>
      <div class="flex justify-end gap-2">
        <button type="button" class="admin-button" @click="regenerating = null">取消</button>
        <button type="button" class="admin-button admin-danger" @click="confirmRegenerate">生成新令牌</button>
      </div>
    </template>
  </Dialog>

  <Dialog v-model:open="deleteBridgeOpen" size="md">
    <template #title>删除 bridge</template>
    <p class="p-5 text-[13px] leading-relaxed text-slate-600">
      删除「{{ deletingBridge?.name }}」后站点不再访问它，它的令牌作废。那台机器上的进程不会自动停止，需要自己关掉。
    </p>
    <template #footer>
      <div class="flex justify-end gap-2">
        <button type="button" class="admin-button" @click="deletingBridge = null">取消</button>
        <button type="button" class="admin-button admin-danger" @click="confirmDeleteBridge">删除</button>
      </div>
    </template>
  </Dialog>
</template>
