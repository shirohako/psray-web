import type { AdminSaveTransferSource, AdminSaveTransferStatus, AdminSaveTransferSupport, AdminSaveTransferTier, AdminSaveTransferWarning } from '~/types/admin'

/** Labels and options for the save transfer admin (`/admin/save-transfers`). */

export const SAVE_TRANSFER_STATUS_OPTIONS: { value: AdminSaveTransferStatus; label: string }[] = [
  { value: 'published', label: '已发布' },
  { value: 'candidate', label: '待确认' },
  { value: 'hidden', label: '已隐藏' },
]

export const SAVE_TRANSFER_SOURCE_OPTIONS: { value: AdminSaveTransferSource; label: string }[] = [
  { value: 'detected', label: '自动检测' },
  { value: 'admin', label: '管理员' },
]

export const SAVE_TRANSFER_TIER_OPTIONS: { value: AdminSaveTransferTier; label: string }[] = [
  { value: 'instant', label: '秒白' },
  { value: 'partial', label: '部分跳杯' },
  { value: 'retrigger', label: 'Cross-save' },
]

export const SAVE_TRANSFER_SUPPORT_OPTIONS: { value: AdminSaveTransferSupport; label: string }[] = [
  { value: 'confirmed', label: '数据确认' },
  { value: 'weak', label: '弱迹象' },
  { value: 'none', label: '数据否定' },
  { value: 'insufficient', label: '样本不足' },
]

export const SAVE_TRANSFER_SORT_OPTIONS = [
  { value: 'popular', label: '人气' },
  { value: 'updated', label: '最近更新' },
  { value: 'latest', label: '最新创建' },
  { value: 'name', label: '标题' },
]

export const SAVE_TRANSFER_DIRECTION_OPTIONS = [
  { value: 'to_ps5', label: 'PS4 → PS5' },
  { value: 'to_ps4', label: 'PS5 → PS4' },
  { value: 'both', label: '双向' },
]

export const SAVE_TRANSFER_FLAG_LABELS: Record<string, string> = {
  in_game_transfer: '游戏内传档',
  cloud_storage: '云存档',
  keep_pre_trophy_save: '保留跳杯前存档',
  dlc_not_carried: 'DLC 不继承',
  publisher_account: '厂商账号',
  account_progress: '在线账号进度',
  upgrade_required: '需升级版',
}

export const SAVE_TRANSFER_WARNING_LABELS: Record<AdminSaveTransferWarning['code'], string> = {
  direction_mismatch: '数据确认了条目里没有的方向',
  no_evidence: '标为自动解锁，但足够多的两代玩家里没有迹象',
  evidence_dropped: '之前的证据消失了',
  unmatched: '没有任何奖杯组',
}

/**
 * Only `retrigger` directions (the other one doesn't work or is `retrigger` too). The data can't tell
 * that tier apart from normal play, so these are left to admins: the weekly check skips them.
 */
export function saveTransferRetriggerOnly(entry: { to_ps5: AdminSaveTransferTier | null; to_ps4: AdminSaveTransferTier | null }): boolean {
  const tiers = [entry.to_ps5, entry.to_ps4].filter(tier => tier !== null)
  return tiers.length > 0 && tiers.every(tier => tier === 'retrigger')
}

export const SAVE_TRANSFER_TONE: Record<string, string> = {
  published: 'bg-emerald-50 text-emerald-700',
  candidate: 'bg-amber-50 text-amber-700',
  hidden: 'bg-red-50 text-red-700',
  instant: 'bg-cyan-50 text-cyan-700',
  partial: 'bg-sky-50 text-sky-700',
  retrigger: 'bg-slate-100 text-slate-600',
  confirmed: 'bg-emerald-50 text-emerald-700',
  weak: 'bg-amber-50 text-amber-700',
  none: 'bg-red-50 text-red-700',
  insufficient: 'bg-slate-100 text-slate-500',
}

export const saveTransferOptionLabel = (options: { value: string; label: string }[], value: string | null | undefined) =>
  value == null ? '—' : options.find(option => option.value === value)?.label ?? value

/** Interface locales the notes can be written in, in the editor's order. */
export const SAVE_TRANSFER_NOTE_LOCALES = [
  { code: 'zh-Hans', label: '简体中文' },
  { code: 'en', label: 'English' },
  { code: 'ja', label: '日本語' },
  { code: 'zh-Hant', label: '繁體中文' },
  { code: 'ko', label: '한국어' },
]
