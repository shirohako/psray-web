import type { AdminTipFields, LogLine, MailCategory, MailLocale, PenaltyLevel, PurgeCategory } from '~/types/admin'
import { TIP_LANGUAGE_CODES } from '~/utils/tip'

/**
 * Admin console helpers: option lists and labels, value formatting, and the
 * parsers the forms share. API shapes live in `~/types/admin`.
 */

// ── Penalties ────────────────────────────────────────────────────────────────

/** Penalty levels, mildest first. The API has no default: picking the wrong
    one can delete an account, so the admin always chooses. */
export const PENALTY_LEVELS: {
  value: PenaltyLevel
  label: string
  effect: string
}[] = [
  {
    value: 'ranking_ban',
    label: '禁止排名',
    effect: '清空现有名次，不再参与任何排行榜；仍可同步与登录，数据全部保留。',
  },
  {
    value: 'termination',
    label: '永久停用',
    effect: '禁止同步与登录，删除该用户的全部数据连同用户行，资料页随之消失。',
  },
]
export const PENALTY_LEVEL_LABELS = Object.fromEntries(
  PENALTY_LEVELS.map((l) => [l.value, l.label]),
) as Record<PenaltyLevel, string>
/** How a purge report groups what it deletes, account data first. */
export const PURGE_CATEGORIES: { key: PurgeCategory; label: string; note: string }[] = [
  { key: 'account', label: '账户数据', note: '站内账户数据，删除后无法恢复' },
  { key: 'sync', label: '同步数据', note: '来自 PSN 同步' },
]
/** The API saves evidence for at most this many trophy sets per ban. */
export const BAN_EVIDENCE_MAX = 20
/** Play check verdicts: label, what it means, and the colours of its badge. */
export const PLAY_CHECK_VERDICTS: Record<
  'normal' | 'unusual' | 'abnormal',
  { label: string; note: string; tone: string }
> = {
  normal: {
    label: '正常',
    note: '时间线和绝大多数白金玩家一致。',
    tone: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  unusual: {
    label: '少见',
    note: '比 99% 的白金玩家更异常，但证据不足以说明不是正常游玩；速通玩家常落在这一档。',
    tone: 'border-amber-200 bg-amber-50 text-amber-900',
  },
  abnormal: {
    label: '不是正常在玩',
    note: '比 99.9% 的白金玩家更异常，且多个奖杯有强证据。是否作弊请看证据判断。',
    tone: 'border-red-200 bg-red-50 text-red-900',
  },
}
/** Why a play check could not score, by `status`. */
export const PLAY_CHECK_STATUS_NOTES: Record<string, string> = {
  not_hot: '这个奖杯组不是热门组（站内白金不到 2000 人），样本不够，没有模型。',
  no_model: '这个奖杯组还没有建模。模型每月 1 日重建，也可以在服务器上执行 trophy:build-play-models。',
  save_import:
    '这个游戏有大量玩家一次性解锁成片奖杯（可以导入旧版本存档），成片解锁在这里是正常现象，所以不评分。',
  insufficient: '这个奖杯组的参考玩家不足，不评分。',
  no_trophies: '该玩家在这个奖杯组没有带获得时间的奖杯。',
  timestamps_incomplete: '该玩家在这个奖杯组有奖杯缺获得时间，无法判定。',
}
/**
 * A trophy set typed into the play check: a database ID, an NPWR ID, or a
 * `/trophies/{id}` link. Returns what the API takes, or `null` when it is none
 * of them.
 */
export function adminParseTrophySetRef(text: string): string | null {
  const value = text.trim()
  if (/^\d+$/.test(value)) return value
  if (/^NPWR\d+_\d+$/i.test(value)) return value.toUpperCase()
  return /\/trophies\/(\d+)(?:[/?#]|$)/.exec(value)?.[1] ?? null
}
/**
 * Read evidence trophy-set IDs from free text: plain IDs or pasted trophy
 * page links (`/trophies/123`), separated by spaces, commas or new lines.
 * Duplicates collapse; anything else is returned as invalid.
 */
export function adminParseTrophySetIds(text: string): {
  ids: number[]
  invalid: string[]
} {
  const ids: number[] = []
  const invalid: string[] = []
  for (const token of text.split(/[\s,，、;；]+/).filter(Boolean)) {
    const match = /^\d+$/.test(token)
      ? token
      : /\/trophies\/(\d+)(?:[/?#]|$)/.exec(token)?.[1]
    const id = match ? Number(match) : 0
    if (!Number.isSafeInteger(id) || id < 1) invalid.push(token)
    else if (!ids.includes(id)) ids.push(id)
  }
  return { ids, invalid }
}
/** UTF-8 length, which is how the API limits penalty reasons. */
export function adminUtf8Bytes(text: string): number {
  return new TextEncoder().encode(text).length
}

// ── Mail ─────────────────────────────────────────────────────────────────────

export const MAIL_CATEGORIES = [
  { value: 'transactional', label: '账户与安全', note: '验证码、反馈回复等，总是发送、不能退订' },
  { value: 'important', label: '重要通知', note: '故障、维护等' },
  { value: 'features', label: '新功能通知', note: '' },
  { value: 'other', label: '其他推送', note: '' },
] as const satisfies readonly { value: MailCategory, label: string, note: string }[]
export const MAIL_CATEGORY_LABELS = Object.fromEntries(MAIL_CATEGORIES.map((c) => [c.value, c.label])) as Record<MailCategory, string>
/** Categories a campaign template can take: the ones subscribers can switch off. */
export const MAIL_CAMPAIGN_CATEGORIES = MAIL_CATEGORIES.filter((c) => c.value !== 'transactional')
export const MAIL_STATUSES = [
  { value: 'queued', label: '排队中' },
  { value: 'sent', label: '已发送' },
  { value: 'failed', label: '失败' },
  { value: 'skipped', label: '已跳过' },
  { value: 'cancelled', label: '已取消' },
] as const
export const MAIL_LOCALES = [
  { value: 'zh-Hans', label: '简体中文' },
  { value: 'zh-Hant', label: '繁體中文' },
  { value: 'ja', label: '日本語' },
  { value: 'en', label: 'English' },
  { value: 'ko', label: '한국어' },
] as const satisfies readonly { value: MailLocale, label: string }[]
export const MAIL_LOCALE_LABELS: Record<string, string> = Object.fromEntries(MAIL_LOCALES.map((l) => [l.value, l.label]))
/** A variable as template copy writes it, `{{ name }}`. Built in script: a literal one in a Vue template would end the interpolation. */
export function adminMailPlaceholder(name: string): string {
  return '{' + '{ ' + name + ' }' + '}'
}
/** Mails of a campaign that are done with, whatever the outcome. */
export function adminCampaignFinished(progress: Record<string, number>): number {
  return (progress.sent ?? 0) + (progress.failed ?? 0) + (progress.skipped ?? 0) + (progress.cancelled ?? 0)
}

// ── Feedback ─────────────────────────────────────────────────────────────────

/** Feedback type / visibility labels and filter options (statuses go through `statusLabels`). */
export const FEEDBACK_TYPE_OPTIONS = [
  { value: 'bug', label: 'Bug' },
  { value: 'suggestion', label: '建议' },
  { value: 'other', label: '其他' },
]
export const FEEDBACK_STATUS_OPTIONS = [
  { value: 'open', label: '待处理' },
  { value: 'in_progress', label: '处理中' },
  { value: 'done', label: '已完成' },
  { value: 'declined', label: '不处理' },
]
export const FEEDBACK_VISIBILITY_OPTIONS = [
  { value: 'pending', label: '待审核' },
  { value: 'public', label: '公开' },
  { value: 'hidden', label: '已隐藏' },
]
export const FEEDBACK_TYPE_LABELS: Record<string, string> = Object.fromEntries(FEEDBACK_TYPE_OPTIONS.map((o) => [o.value, o.label]))
export const FEEDBACK_VISIBILITY_LABELS: Record<string, string> = Object.fromEntries(FEEDBACK_VISIBILITY_OPTIONS.map((o) => [o.value, o.label]))

// ── Trophy tips ──────────────────────────────────────────────────────────────

export const TIP_SORT_OPTIONS = [
  { value: 'latest', label: '最新发布' },
  { value: 'updated', label: '最近修改' },
  { value: 'helpful', label: '「有帮助」最多' },
  { value: 'unhelpful', label: '「无帮助」最多' },
]
export const TIP_SPOILER_OPTIONS = [
  { value: '1', label: '含剧透' },
  { value: '0', label: '不含剧透' },
]
/** Languages a Tip can be written in, named in Chinese like the rest of the console. */
export const TIP_LANGUAGE_OPTIONS = TIP_LANGUAGE_CODES.map((code) => ({ value: code, label: `${chineseLanguageName(code)}（${code}）` }))
export const TIP_LANGUAGE_LABELS: Record<string, string> = Object.fromEntries(TIP_LANGUAGE_CODES.map((code) => [code, chineseLanguageName(code)]))
function chineseLanguageName(code: string): string {
  try {
    return new Intl.DisplayNames(['zh-Hans'], { type: 'language' }).of(code) ?? code
  } catch {
    return code
  }
}
/** What an edit form changed (content compared trimmed), ready to PATCH; empty when nothing did. */
export function adminTipChanges(saved: AdminTipFields, form: AdminTipFields): Partial<AdminTipFields> {
  const changes: Partial<AdminTipFields> = {}
  const content = form.content.trim()
  if (content !== saved.content) changes.content = content
  if (form.language !== saved.language) changes.language = form.language
  if (form.has_spoiler !== saved.has_spoiler) changes.has_spoiler = form.has_spoiler
  if (form.missable !== saved.missable) changes.missable = form.missable
  return changes
}

// ── Trophy sets ──────────────────────────────────────────────────────────────

export const TROPHY_SET_SORT_OPTIONS = [
  { value: 'latest', label: '最新入库' },
  { value: 'updated', label: '最近更新' },
  { value: 'owners', label: '玩家最多' },
]

// ── Logs ─────────────────────────────────────────────────────────────────────

/** pino-style levels of the PSN bridge's NDJSON log, as the viewer's tints. */
const JSON_LOG_LEVELS: Record<string, LogLine['level']> = {
  fatal: 'error',
  error: 'error',
  warn: 'warning',
  info: 'info',
  debug: 'info',
  trace: 'info',
}

/**
 * A line of the PSN bridge log (`psn-bridge` source): one JSON object with
 * `level` and `time`. Returns null for anything else.
 */
function jsonLogLine(line: string): LogLine | null {
  if (!line.startsWith('{')) return null
  try {
    const entry = JSON.parse(line) as { level?: unknown; time?: unknown }
    const level = typeof entry.level === 'string' ? JSON_LOG_LEVELS[entry.level] : undefined
    if (!level) return null
    return { text: line, stamp: typeof entry.time === 'string' ? `[${entry.time}]` : '', level }
  }
  catch {
    return null
  }
}

/**
 * Split a log window into lines and tag each with a severity so the viewer
 * can tint it; the text itself stays verbatim, with a leading `[timestamp]`
 * split off. JSON lines (the PSN bridge log) take their level from `level`
 * and their stamp from `time`, and keep the whole object as text.
 */
export function adminLogLines(text: string): LogLine[] {
  return text.split('\n').map((line) => {
    const json = jsonLogLine(line)
    if (json) return json
    const level = /\.(ERROR|CRITICAL|ALERT|EMERGENCY)\b/.test(line)
      ? 'error'
      : /\.WARNING\b/.test(line)
        ? 'warning'
        : /^(#\d+ |Stack trace:|\s+at )/.test(line)
          ? 'trace'
          : 'info'
    const stamp = /^\[[^\]]+\]/.exec(line)?.[0] ?? ''
    return { text: line.slice(stamp.length), stamp, level }
  })
}

// ── Labels and formatting ────────────────────────────────────────────────────

export const statusLabels: Record<string, string> = {
  success: '成功',
  failed: '失败',
  partial: '部分失败',
  released: '已放回队列',
  running: '执行中',
  queued: '等待执行',
  pending: '等待执行',
  completed: '完成',
  skipped: '已跳过',
  healthy: '正常',
  stale: '心跳过期',
  unknown: '未知',
  unavailable: '不可用',
  suspected_interrupted: '疑似中断',
  online: '在线',
  offline: '离线',
  paused: '已暂停',
  termination: '永久停用',
  ranking_ban: '禁止排名',
  user: '普通用户',
  moderator: '版主',
  admin: '管理员',
  dispatched: '已派发',
  manual: '手动',
  automatic: '自动',
  sent: '已发送',
  sending: '发送中',
  cancelled: '已取消',
  open: '待处理',
  in_progress: '处理中',
  done: '已完成',
  declined: '不处理',
}
export const fieldLabels: Record<string, string> = {
  id: 'ID',
  psnid: 'PSN ID',
  account_id: 'Account ID',
  user_id: '用户 ID',
  guest_name: '访客昵称',
  ip_address: 'IP',
  user_agent: 'User-Agent',
  visibility: '可见性',
  reply_count: '回复数',
  has_staff_reply: '有官方回复',
  awaiting_reply: '待回复',
  notifies_author: '回复会发邮件',
  last_activity_at: '最后活动',
  reviewed_by: '审核人',
  reviewed_at: '审核时间',
  actor_id: '管理员 ID',
  moderator_user_id: '执行人 ID',
  name: '名称',
  role: '角色',
  country: '地区',
  status: '状态',
  created_at: '创建时间',
  updated_at: '更新时间',
  registered_at: '注册时间',
  last_synced_at: '最近同步',
  sync_next_at: '下次同步',
  sync_interval: '同步间隔（小时）',
  reason_description: '处罚理由',
  reason: '操作理由',
  penalty_level: '处罚类型',
  penalty_source: '处罚来源',
  internal_note: '内部备注',
  evidence: '证据',
  revoked_at: '撤销时间',
  revoked_by_user_id: '撤销人 ID',
  revocation_reason: '撤销理由',
  data_purged_at: '清理完成时间',
  level: '处罚等级',
  banned_at: '封禁时间',
  reason_code: '理由代码',
  moderator: '执行人',
  evidence_count: '证据条数',
  is_psnprofiles_banned: 'PSNProfiles 已封禁',
  queue: '队列',
  job: '任务类型',
  subject: '业务对象',
  attempt: '尝试次数',
  attempts: '尝试次数',
  duration_ms: '耗时',
  items_total: '分项总数',
  items_failed: '分项失败',
  items_skipped: '分项跳过',
  error: '错误',
  exception: '异常堆栈',
  context: '上下文',
  stage: '失败阶段',
  error_message: '错误说明',
  np_communication_id: '奖杯组编号',
  np_service_name: 'PSN 服务',
  started_at: '开始时间',
  finished_at: '结束时间',
  failed_at: '失败时间',
  exit_code: '退出码',
  output: '输出',
  task: '任务',
  command: '任务命令',
  description: '任务说明',
  expression: '调度规则',
  frequency: '执行频率',
  timezone: '时区',
  next_run_at: '下次计划执行',
  last_run: '最近执行',
  history_available: '执行历史可用',
  run_counts: '执行统计',
  platform: '平台',
  version: '版本',
  detail: '说明',
  language: '语言',
  language_code: '语言',
  source: '来源',
  is_default: '默认语言',
  trophy_id: '奖杯 ID',
  trophy_set_id: '奖杯组 ID',
  trophy_set: '奖杯组',
  psn_trophy_id: 'PSN 奖杯编号',
  psn_group_id: '分组',
  type: '类型',
  content: '攻略内容',
  content_type: '内容格式',
  has_spoiler: '包含剧透',
  missable: '易错过',
  vote_up_count: '有帮助',
  vote_down_count: '无帮助',
  points: '点数',
  trophy_level: '奖杯等级',
  platinum: '白金',
  gold: '金杯',
  silver: '银杯',
  bronze: '铜杯',
  rank: '全球排名',
  server_rank: '地区排名',
  is_rankable: '排名资格',
  is_profile_public: '资料公开',
  is_plus: 'PS Plus',
  progress: '进度',
  played_game_count: '游玩游戏数',
  completed_game_count: '完成游戏数',
  user: '用户',
  penalties: '处罚历史',
  sync: '同步状态',
  state: '当前状态',
  penalty: '处罚',
  operation: '清理操作',
  result: '执行结果',
  set: '奖杯组',
  trophies: '奖杯清单',
  translations: '翻译覆盖',
  trophy: '奖杯',
  group_translations_count: '已翻译分组数',
  trophy_translations_count: '已翻译奖杯数',
  action: '操作类型',
  before: '变更前',
  after: '变更后',
  request_id: '请求 ID',
  audit_id: '审计 ID',
  http_status: 'HTTP 状态',
  available: '服务可用',
  retryable: '支持重试',
  retry_note: '重试说明',
  connection: '连接',
  uuid: '任务 UUID',
  owners: '拥有者',
  completed: '已完成',
  tip_count: '攻略数量',
  tip_vote_count: '累计有帮助',
  defined_trophies: '奖杯定义',
  avatar_url: '头像地址',
  icon_url: '图标地址',
  banner_url: '横幅地址',
  about_me: '简介',
  auto_sync_enabled: '自动同步开关',
  sync_min_level: '同步最低等级',
}
export function adminValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'boolean') return value ? '是' : '否'
  if (typeof value === 'object')
    return Array.isArray(value) ? value.map(adminValue).join('、') : '详情'
  return statusLabels[String(value)] ?? String(value)
}
const pad = (n: number) => String(n).padStart(2, '0')
/**
 * Parse an admin API timestamp. The API speaks UTC: zone-less strings
 * ("2026-09-24 01:10:02") are read as UTC, numbers as Unix seconds.
 */
export function adminParseDate(value: unknown): Date | null {
  if (value === null || value === undefined || value === '') return null
  if (typeof value === 'number') return new Date(value * 1000)
  const text = String(value).trim()
  const zoneless = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(text)
  const date = new Date(zoneless ? text.replace(' ', 'T') + 'Z' : text)
  return Number.isNaN(date.getTime()) ? null : date
}
/** Format a timestamp in the browser's time zone as "YYYY-MM-DD HH:mm:ss". */
export function adminDate(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—'
  const date = value instanceof Date ? value : adminParseDate(value)
  if (!date) return String(value)
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  )
}
/**
 * Humanize a duration in milliseconds: "842 毫秒", "1.8 秒", "3 分 12 秒",
 * "2 小时 5 分", "1 天 3 小时". Non-numeric values pass through.
 */
export function adminDuration(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—'
  const ms = Number(value)
  if (!Number.isFinite(ms) || ms < 0) return String(value)
  if (ms < 1000) return `${Math.round(ms)} 毫秒`
  const seconds = ms / 1000
  if (seconds < 60)
    return `${seconds < 10 ? Number(seconds.toFixed(1)) : Math.round(seconds)} 秒`
  const total = Math.round(seconds)
  const [d, h, m, s] = [
    Math.floor(total / 86400),
    Math.floor((total % 86400) / 3600),
    Math.floor((total % 3600) / 60),
    total % 60,
  ]
  const parts = d
    ? [[d, '天'], [h, '小时']]
    : h
      ? [[h, '小时'], [m, '分']]
      : [[m, '分'], [s, '秒']]
  return parts
    .filter(([n], i) => i === 0 || n)
    .map(([n, unit]) => `${n} ${unit}`)
    .join(' ')
}
/**
 * Display a record field: timestamps (`*_at`) in local time, durations
 * (`*_ms`) humanized, the rest as-is.
 */
export function adminField(key: string, value: unknown): string {
  if (typeof value === 'boolean') return adminValue(value)
  if (key.endsWith('_at')) return adminDate(value)
  if (key.endsWith('_ms')) return adminDuration(value)
  return adminValue(value)
}
/**
 * Convert a local `datetime-local` value ("YYYY-MM-DDTHH:mm") to the UTC
 * "YYYY-MM-DDTHH:mm" the API filters on. Other values pass through.
 */
export function adminLocalToUtc(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value)) return value
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toISOString().slice(0, 16)
}

// ── API ──────────────────────────────────────────────────────────────────────

export function adminApiPrefix(base: string): string {
  return `${base.replace(/\/+$/, '')}/admin`
}
export function adminQuery(query: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(query).filter(
      ([key, value]) =>
        !['detail', 'tab'].includes(key) && value !== '' && value != null,
    ),
  )
}

// ── PSN connection ───────────────────────────────────────────────────────────

const PSN_STATES: Record<string, { label: string; tone: 'good' | 'warn' | 'bad' | 'muted' }> = {
  ready: { label: '可用', tone: 'good' },
  authenticating: { label: '登录中', tone: 'muted' },
  degraded: { label: '暂时登录不上', tone: 'warn' },
  npsso_invalid: { label: 'npsso 失效', tone: 'bad' },
  failed: { label: '登录失败', tone: 'bad' },
  unconfigured: { label: '未配置', tone: 'muted' },
}

/** Tag text and tone for a PSN account; a disabled account is just "已停用". */
export function adminPsnState(state: string | null, enabled: boolean): { label: string; tone: 'good' | 'warn' | 'bad' | 'muted' } {
  if (!enabled) return { label: '已停用', tone: 'muted' }
  return PSN_STATES[state ?? ''] ?? { label: state ?? '未知', tone: 'muted' }
}

/** Whole days from `now` until `value` (negative once past); null without a date. */
export function adminDaysLeft(value: unknown, now: Date = new Date()): number | null {
  const date = value instanceof Date ? value : adminParseDate(value)
  if (!date) return null
  return Math.floor((date.getTime() - now.getTime()) / 86_400_000)
}

/** Data endpoints of the bridge; ops calls (status, health, reload) don't count as traffic. */
const PSN_OPS_ENDPOINTS = new Set(['status', 'ready', 'live', 'reload', 'verify'])

/**
 * The bridge's cumulative counters (since it started) boiled down for the side
 * panel: requests served, those that failed (429 / 5xx), and calls turned away
 * by the rate limiter.
 */
export function adminPsnTotals(counters: Record<string, number> | undefined): { requests: number; failed: number; rateLimited: number } {
  let requests = 0
  let failed = 0
  let rateLimited = 0
  for (const [key, value] of Object.entries(counters ?? {})) {
    const [kind, name, outcome] = key.split('.')
    if (kind === 'http' && name && !PSN_OPS_ENDPOINTS.has(name)) {
      requests += value
      const status = Number(outcome)
      if (status === 429 || status >= 500) failed += value
    } else if (kind === 'limiter' && name === 'rejected') {
      rateLimited += value
    }
  }
  return { requests, failed, rateLimited }
}

