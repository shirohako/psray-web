<script setup lang="ts">
import { Check, Copy } from 'lucide'
/**
 * A bridge's token, right after it was added or regenerated: the only time the
 * API returns it. Shown as the env line the other machine needs, with a copy
 * button; closing forgets it.
 */
const props = defineProps<{ name: string; token: string; regenerated: boolean }>()
const open = defineModel<boolean>('open', { required: true })

const line = computed(() => `PSN_BRIDGE_TOKEN=${props.token}`)
const copied = ref(false)
watch(open, () => { copied.value = false })
async function copy() {
  await navigator.clipboard.writeText(line.value)
  copied.value = true
}
</script>
<template>
  <Dialog v-model:open="open" size="lg">
    <template #title>{{ regenerated ? `「${name}」的新令牌` : `已添加 bridge「${name}」` }}</template>
    <div class="space-y-3 p-5 text-[13px] leading-relaxed text-slate-600">
      <p>
        这是它的令牌，<b class="text-slate-900">只显示这一次</b>。写进那台机器的
        <code class="font-mono">/etc/psray-bridge.env</code>，然后（重新）启动 bridge：
      </p>
      <div class="flex items-stretch gap-2">
        <code class="min-w-0 flex-1 break-all rounded-lg bg-slate-900 px-3 py-2.5 font-mono text-[11px] text-slate-100">{{ line }}</code>
        <button type="button" class="admin-button shrink-0" @click="copy">
          <LucideIcon :icon="copied ? Check : Copy" class="size-3.5" />{{ copied ? '已复制' : '复制' }}
        </button>
      </div>
      <p v-if="regenerated" class="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
        旧令牌已经作废：那台机器更新令牌并重启之前，发给它的请求都会被拒绝，请求暂时都去别的 bridge。
      </p>
      <p v-else class="text-xs text-slate-500">
        部署步骤见 <span class="font-mono">docs/psn-bridge.md</span> 的「部署到别的机器」。它连上之后，给它添加账号才会开始分到请求。
      </p>
    </div>
    <template #footer>
      <div class="flex justify-end">
        <button type="button" class="admin-button admin-primary" @click="open = false">我已保存</button>
      </div>
    </template>
  </Dialog>
</template>
