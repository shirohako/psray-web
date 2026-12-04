<script setup lang="ts">
import type { AdminPsnBridgeNode, AdminPsnBridgeSaved } from '~/types/admin'
/**
 * Add a bridge deployed on another machine, or edit one (`bridge` given). Adding
 * answers with its token, shown once by the page. This machine's bridge can only
 * be renamed or disabled (its address is the env's); a bridge with accounts
 * keeps its address, so their npsso can't be sent somewhere else.
 */
const props = defineProps<{ bridge: AdminPsnBridgeNode | null }>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ saved: [result: AdminPsnBridgeSaved] }>()
const api = useAdminApi()

const name = ref(''),
  url = ref(''),
  enabled = ref(true),
  busy = ref(false),
  error = ref<any>(null)
let key = crypto.randomUUID()
watch(open, (isOpen) => {
  if (!isOpen) return
  name.value = props.bridge?.name ?? ''
  url.value = props.bridge?.url ?? 'https://'
  enabled.value = props.bridge?.is_enabled ?? true
  error.value = null
  key = crypto.randomUUID()
})
watch([name, url, enabled], () => {
  if (!busy.value) key = crypto.randomUUID()
})

const urlLocked = computed(() => !!props.bridge && (props.bridge.is_local || props.bridge.account_count > 0))
const canSubmit = computed(() => !busy.value && !!name.value.trim() && (urlLocked.value || url.value.trim().length > 'https://'.length))

async function submit() {
  if (!canSubmit.value) return
  busy.value = true
  error.value = null
  try {
    let result: AdminPsnBridgeSaved
    if (props.bridge) {
      const changes: Record<string, unknown> = {}
      if (name.value.trim() !== props.bridge.name) changes.name = name.value.trim()
      if (!urlLocked.value && url.value.trim() !== props.bridge.url) changes.url = url.value.trim()
      if (enabled.value !== props.bridge.is_enabled) changes.is_enabled = enabled.value
      result = await api.write<AdminPsnBridgeSaved>(`/psn/bridges/${props.bridge.id}`, changes, 'patch', key)
    } else {
      result = await api.write<AdminPsnBridgeSaved>('/psn/bridges', { name: name.value.trim(), url: url.value.trim() }, 'post', key)
    }
    emit('saved', result)
    open.value = false
  } catch (e) {
    error.value = e
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <Dialog v-model:open="open" size="lg">
    <template #title>{{ bridge ? `编辑 bridge：${bridge.name}` : '添加 bridge' }}</template>
    <form id="admin-psn-bridge-form" class="space-y-4 p-5" @submit.prevent="submit">
      <p v-if="!bridge" class="text-xs leading-relaxed text-slate-500">
        部署在别的机器上的 bridge：那台机器上的 bridge 只听回环地址，前面由 Caddy / nginx 做 TLS。保存后会显示它的令牌（只显示一次），
        部署步骤见 <span class="font-mono">docs/psn-bridge.md</span> 的「部署到别的机器」。
      </p>
      <div>
        <label for="admin-psn-bridge-name" class="mb-1.5 block text-xs font-medium text-slate-700">名称</label>
        <input id="admin-psn-bridge-name" v-model="name" class="admin-input" maxlength="64" placeholder="如 tokyo" autocomplete="off">
      </div>
      <div v-if="!bridge?.is_local">
        <label for="admin-psn-bridge-url" class="mb-1.5 block text-xs font-medium text-slate-700">地址</label>
        <input
          id="admin-psn-bridge-url"
          v-model="url"
          class="admin-input font-mono disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500"
          maxlength="255"
          placeholder="https://bridge-tokyo.example.com"
          autocomplete="off"
          spellcheck="false"
          :disabled="urlLocked"
        >
        <p class="mt-1.5 text-[11px] leading-relaxed text-slate-400">
          <template v-if="urlLocked">这个 bridge 上还有账号，不能改地址：地址一改，它们的 npsso 就会发到新地址。先把账号换到别的 bridge（需重新填 npsso），或新建一个 bridge。</template>
          <template v-else>只写 https://主机[:端口]，不带路径。推给它的配置里有 npsso，所以必须是 https。</template>
        </p>
      </div>
      <p v-else class="text-xs leading-relaxed text-slate-500">本机 bridge 的地址由环境变量 <code class="font-mono">PSN_API_URL</code> 决定。</p>
      <label v-if="bridge" class="flex items-start gap-2 text-xs text-slate-700">
        <input v-model="enabled" type="checkbox" class="mt-0.5">
        <span>启用<span class="block text-[11px] text-slate-400">停用后不分请求、不推配置、不检查；它的账号也就用不上了。</span></span>
      </label>
      <AdminError :error="error" />
    </form>
    <template #footer>
      <div class="flex justify-end gap-2">
        <button type="button" class="admin-button" @click="open = false">取消</button>
        <button form="admin-psn-bridge-form" class="admin-button admin-primary" :disabled="!canSubmit">
          {{ busy ? '正在保存…' : bridge ? '保存' : '添加并生成令牌' }}
        </button>
      </div>
    </template>
  </Dialog>
</template>
