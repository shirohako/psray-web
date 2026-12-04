<script setup lang="ts">
import type { AdminPsnAccount, AdminPsnBridgeNode, AdminPsnSaved } from '~/types/admin'
/**
 * Add a PSN account, or replace an account's npsso (`account` given). After
 * saving, its bridge signs in with it straight away; the answer says whether
 * Sony accepted it, and the dialog stays open on a rejection so the admin can
 * paste another one. The npsso never comes back from the API.
 *
 * With more than one bridge, this is also where the account's bridge is chosen:
 * only together with an npsso, because the npsso goes to that bridge alone.
 */
const props = defineProps<{
  account: AdminPsnAccount | null
  bridges: AdminPsnBridgeNode[]
  /** Preselected for a new account (the bridge whose tab is open). */
  defaultBridgeId: number | null
}>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ saved: [result: AdminPsnSaved] }>()
const api = useAdminApi()

const label = ref(''),
  npsso = ref(''),
  bridgeId = ref<number>(1),
  busy = ref(false),
  error = ref<any>(null),
  rejected = ref(false)
let key = crypto.randomUUID()
watch(open, (isOpen) => {
  if (!isOpen) return
  label.value = ''
  npsso.value = ''
  bridgeId.value = props.account?.psn_bridge_id ?? props.defaultBridgeId ?? props.bridges.find((b) => b.is_local)?.id ?? 1
  error.value = null
  rejected.value = false
  key = crypto.randomUUID()
})
watch([label, npsso, bridgeId], () => {
  if (!busy.value) key = crypto.randomUUID()
})

// Disabled bridges are still offered when the account is already on one, so the current choice shows.
const bridgeOptions = computed(() =>
  props.bridges
    .filter((b) => b.is_enabled || b.id === props.account?.psn_bridge_id)
    .map((b) => ({ value: b.id, label: b.name, hint: b.is_local ? '本机' : b.url ?? undefined })),
)
const moving = computed(() => !!props.account && bridgeId.value !== props.account.psn_bridge_id)

async function submit() {
  if (busy.value || !npsso.value.trim() || (!props.account && !label.value.trim())) return
  busy.value = true
  error.value = null
  rejected.value = false
  try {
    const result = props.account
      ? await api.write<AdminPsnSaved>(
          `/psn/accounts/${props.account.id}`,
          { npsso: npsso.value.trim(), ...(moving.value ? { psn_bridge_id: bridgeId.value } : {}) },
          'patch',
          key,
        )
      : await api.write<AdminPsnSaved>(
          '/psn/accounts',
          { label: label.value.trim(), npsso: npsso.value.trim(), ...(props.bridges.length > 1 ? { psn_bridge_id: bridgeId.value } : {}) },
          'post',
          key,
        )
    emit('saved', result)
    // Saved either way; keep the dialog open only when Sony said no, to try another.
    if (result.account.npsso_valid === false) {
      rejected.value = true
      npsso.value = ''
    } else {
      open.value = false
    }
  } catch (e) {
    error.value = e
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <Dialog v-model:open="open" size="lg">
    <template #title>{{ account ? `更换 npsso：${account.label}` : '添加 PSN 账号' }}</template>
    <form id="admin-psn-account-form" class="space-y-4 p-5" @submit.prevent="submit">
      <p class="text-xs leading-relaxed text-slate-500">
        用这个 PSN 账号登录 playstation.com，再打开
        <span class="break-all font-mono">https://ca.account.sony.com/api/v1/ssocookie</span>，把页面内容整段粘贴进来即可。
      </p>
      <!-- A password field makes browsers and password managers read this as a
           login form and fill the admin's own PSRay username and password in.
           `new-password` and the managers' ignore flags keep both fields empty. -->
      <div v-if="!account">
        <label for="admin-psn-account-label" class="mb-1.5 block text-xs font-medium text-slate-700">名称</label>
        <input
          id="admin-psn-account-label"
          v-model="label"
          class="admin-input"
          maxlength="64"
          placeholder="如 backup"
          autocomplete="off"
          data-1p-ignore
          data-lpignore="true"
          data-bwignore
        />
      </div>
      <div>
        <label for="admin-psn-account-npsso" class="mb-1.5 block text-xs font-medium text-slate-700">npsso</label>
        <input
          id="admin-psn-account-npsso"
          v-model="npsso"
          type="password"
          class="admin-input"
          placeholder='{"npsso":"…"} 或 64 位 npsso'
          autocomplete="new-password"
          spellcheck="false"
          data-1p-ignore
          data-lpignore="true"
          data-bwignore
        />
        <p class="mt-1.5 text-[11px] leading-relaxed text-slate-400">
          保存后 bridge 立刻用它登录，这里会显示 Sony 是否接受。npsso 只保存在服务器上（加密），之后只显示指纹。
          <template v-if="account">该账号仍然有效的旧会话在失效前照常使用。</template>
        </p>
      </div>
      <div v-if="bridges.length > 1">
        <label for="admin-psn-account-bridge" class="mb-1.5 block text-xs font-medium text-slate-700">由哪个 bridge 使用</label>
        <SelectMenu id="admin-psn-account-bridge" v-model="bridgeId" :options="bridgeOptions" size="md" class="w-full" />
        <p class="mt-1.5 text-[11px] leading-relaxed text-slate-400">
          npsso 只发给这里选的 bridge。<template v-if="account">要换 bridge 只能在这里连同新的 npsso 一起换。</template>
          <span v-if="moving" class="text-amber-700">保存后「{{ account?.bridge_name }}」不再使用这个账号。</span>
        </p>
      </div>
      <p v-if="rejected" class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
        已保存，但 Sony 拒绝了这个 npsso。请确认复制的是这个 PSN 账号刚登录后的值，再粘贴一次。
      </p>
      <AdminError :error="error" />
    </form>
    <template #footer>
      <div class="flex justify-end gap-2">
        <button type="button" class="admin-button" @click="open = false">{{ rejected ? '关闭' : '取消' }}</button>
        <button form="admin-psn-account-form" class="admin-button admin-primary" :disabled="busy || !npsso.trim() || (!account && !label.trim())">
          {{ busy ? '正在登录…' : '保存并登录' }}
        </button>
      </div>
    </template>
  </Dialog>
</template>
