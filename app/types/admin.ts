/**
 * Shapes of the admin API (`/admin/*`). Option lists, labels and formatting
 * for the console live in `~/utils/admin`.
 */
import type { MediaImage } from '~/types/media'

// ── Generic list pages (AdminCollection) ─────────────────────────────────────

export interface AdminColumn {
  key: string
  label: string
  /** Render identifiers (IDs, UUIDs, queue names) in monospace. */
  mono?: boolean
}
export interface AdminFilter {
  key: string
  label: string
  options?: { value: string; label: string }[]
  type?: string
}

// ── Overview ─────────────────────────────────────────────────────────────────

/** `GET /overview`: the console's front page in one request. */
export interface AdminOverview {
  /** Queue job outcomes over the last 24 hours, per status. */
  queue_results: { status: string; count: number }[]
  queues: QueueSummary
  scheduler: ScheduleSummary['scheduler']
  /** Can the site talk to PSN right now, and which accounts need attention. */
  psn: AdminPsnHealth
  /** Auto-sync backlog; `null` when it couldn't be read. */
  sync: AdminSyncBacklog | null
  recent_failures: SyncFailureRecord[]
  updated_at: string
}

export interface AdminPsnHealth {
  /** True when at least one bridge can serve (requests are routed to it). */
  ok: boolean
  /** Why not, when `ok` is false. */
  reason: string | null
  accounts: { label: string; bridge: string | null; state: string | null; problem: string | null }[]
  /** Enabled bridges as of the last scheduled check; `reachable` null = never checked. */
  bridges: { id: number; name: string; reachable: boolean | null; ready: boolean | null; version: string | null }[]
}

export interface AdminSyncBacklog {
  /** Earliest `sync_next_at` among due users not dispatched yet. */
  oldest_due_at: string | null
  /** Due for more than an hour and still not dispatched: should stay 0. */
  overdue_1h: number
  /** Outcome of the last `sync:dispatch-due` run (null: none in the last two days). */
  last_dispatch: {
    at: string
    dispatched: number
    skipped?: 'auto_sync_disabled' | 'workers_unavailable' | 'psn_unavailable' | 'queue_full'
    detail?: string
  } | null
  /** Failed games waiting for the next run / given up after 5 attempts. */
  pending_games: number
  abandoned_games: number
}

// ── Queues, schedules, logs ──────────────────────────────────────────────────

export interface QueueSummary {
  available: boolean
  worker_status: string
  message?: string
  updated_at?: string
  queues: {
    name: string
    waiting: number
    delayed: number
    reserved: number
    /** How long the job at the head of the queue has been waiting; null when empty. */
    oldest_wait_seconds: number | null
  }[]
  /** Supervisors paused (e.g. by `sync:drain`): their queues only fill up. */
  paused_supervisors?: string[]
  supervisors: unknown[]
}
export type ScheduleRunStatus =
  | 'running'
  | 'success'
  | 'failed'
  | 'skipped'
  | 'suspected_interrupted'

export interface ScheduleRunSummary {
  id: number
  status: ScheduleRunStatus
  started_at: string
  finished_at: string | null
  duration_ms: number | null
  exit_code: number | null
  error: string | null
}

export interface ScheduleRunDetail extends ScheduleRunSummary {
  task: string
  output: string | null
}

export interface ScheduleRunCounts {
  total: ScheduleRunResultCounts
  last_24_hours: ScheduleRunResultCounts
  last_7_days: ScheduleRunResultCounts
  last_30_days: ScheduleRunResultCounts
}

export interface ScheduleRunResultCounts {
  success: number
  failed: number
}

export interface ScheduleTask {
  key: string
  command: string
  description: string
  expression: string
  frequency: string
  timezone: string
  next_run_at: string | null
  last_run: ScheduleRunSummary | null
  run_counts: ScheduleRunCounts
  skipped: number
  running: number
  history_available: boolean
}
export interface ScheduleSummary {
  scheduler: {
    available: boolean
    history_available: boolean
    last_seen_at: string | null
    status: 'healthy' | 'stale' | 'unknown' | 'unavailable'
    task_count: number
  }
  tasks: ScheduleTask[]
}
export interface LogWindow {
  available: boolean
  text: string
  next_cursor: string | null
  window_bytes?: number
  file_size?: number
  rotated?: boolean
}
/** One line of a `LogWindow`, split and tagged by `adminLogLines`. */
export interface LogLine {
  /** The leading `[timestamp]`, if any. */
  stamp: string
  /** The rest of the line, verbatim. */
  text: string
  level: 'error' | 'warning' | 'trace' | 'info'
}
/** A row of `GET /sync-failures`; the overview carries the latest few. */
export interface SyncFailureRecord {
  id: number
  psnid: string | null
  np_communication_id: string | null
  stage: string
  error_message: string
  created_at: string
}

// ── Penalties and data purges ────────────────────────────────────────────────

export type PurgeCategory = 'sync' | 'account'
export interface PurgeItem {
  key: string
  label: string
  category: PurgeCategory
  impact: string | null
  count: number
}
export interface PurgeReport {
  items: PurgeItem[]
  totals: Record<PurgeCategory, number>
}
export interface BanEvidenceItem {
  type: string
  trophy_set_id: number
  np_communication_id?: string
  trophy_set_name: string
  platform?: string
  summary: {
    progress: number
    earned: Record<'platinum' | 'gold' | 'silver' | 'bronze', number>
    first_earned_at: string | null
    last_earned_at: string | null
    duration_seconds: number
  } | null
  trophies: unknown[]
}
export interface BanEvidence {
  items: BanEvidenceItem[]
  skipped: (number | string)[]
}
/**
 * The ban target. `synced=false` is an account never synced here: it is
 * resolved through PSN (`psnid` is PSN's canonical spelling) and has no
 * local user or data.
 */
export interface BanTarget {
  id: number | null
  psnid: string
  account_id: string
  registered_at: string | null
  synced: boolean
}
export type PenaltyLevel = 'ranking_ban' | 'termination'
/** `POST /bans` with `dry_run: true`. */
export interface BanPreview {
  dry_run: true
  user: BanTarget
  level: PenaltyLevel
  /** What submitting will do, worded by the API. */
  effect: string
  /** The account already has an active penalty of this level; submitting
      reuses it (and a termination purges again). */
  already_applied: boolean
  requires_account_confirmation: boolean
  purge: PurgeReport | null
  evidence: BanEvidence
}
export interface BanResult {
  penalty_id: number
  level: PenaltyLevel
  user: BanTarget
  purged: PurgeReport | null
  evidence: BanEvidence
}
/** The user `POST /sync-resets` acts on, with stats from before the reset. */
export interface SyncResetTarget {
  id: number
  psnid: string
  account_id: string
  registered_at: string | null
  last_synced_at: string | null
  played_game_count: number
  trophy_count: number
  points: number
  rank: number | null
}
/** `POST /sync-resets` with `dry_run: true`. */
export interface SyncResetPreview {
  dry_run: true
  user: SyncResetTarget
  /** A sync is queued or running; submitting is refused until it ends. */
  syncing: boolean
  /** Sync data only, so `totals.account` is always 0. */
  purge: PurgeReport
}
export interface SyncResetResult {
  queue_id: number
  user: SyncResetTarget
  purged: PurgeReport
}

// ── Mail ─────────────────────────────────────────────────────────────────────

/** Whether a mail honours the subscription switches and can be unsubscribed from. */
export type MailCategory = 'transactional' | 'important' | 'features' | 'other'
/** The five UI languages, which are also the languages mails are sent in. */
export type MailLocale = 'zh-Hans' | 'zh-Hant' | 'ja' | 'en' | 'ko'
/** A row of `GET /mail/logs`; `GET /mail/logs/{id}` adds `uuid`, `error` and `body_html`. */
export interface MailLogRecord {
  id: number
  status: string
  skip_reason: string | null
  category: MailCategory
  template_key: string
  template_name: string | null
  campaign_id: number | null
  user_id: number | null
  psnid: string | null
  to_email: string
  locale: string
  subject: string | null
  attempts: number
  has_body: boolean
  queued_at: string | null
  sent_at: string | null
  failed_at: string | null
  created_at: string
  uuid?: string
  error?: string | null
  body_html?: string | null
}
export interface MailVariable {
  name: string
  label: string
  sample: string
  sensitive: boolean
  /** Rendered as a block of HTML; must stand alone on its own line. */
  block: boolean
}
export interface MailTemplateSummary {
  id: number
  key: string
  name: string
  description: string | null
  category: MailCategory
  is_system: boolean
  locales: string[]
  updated_at: string | null
}
export interface MailTemplateDetail extends MailTemplateSummary {
  variables: MailVariable[]
  translations: Record<string, { subject: string; body: string; updated_at: string | null; updated_by: string | null }>
}
export interface MailPreview {
  subject: string
  html: string
  text: string
  unknown_variables: string[]
}
/** `POST /mail/test` and `POST /mail/templates/{id}/test`: one mail sent right away, past the queue. */
export interface MailTestResult {
  /** Whether the mail server accepted it. */
  ok: boolean
  /** The mailer's own error when it did not. */
  error: string | null
  mail_log_id: number
  /** How it went out; `/mail/test` only. */
  mailer?: string
}
/** `POST /mail/campaigns` with `dry_run: true`: who would get the mail. */
export interface MailCampaignPreview {
  dry_run: true
  template_id: number
  /** Registered users with an email, subscribed or not. */
  registered: number
  /** Those with this category switched on — they get the mail. */
  recipients: number
  unsubscribed: number
  /** Recipients whose language the template lacks; they get `sent_in`. */
  fallback_recipients: number
  locales: { locale: string; recipients: number; has_translation: boolean; sent_in: string | null }[]
  per_minute: number
  estimated_minutes: number
}
export interface MailCampaign {
  id: number
  template_id: number
  template_key: string
  name: string
  category: MailCategory
  status: 'sending' | 'completed' | 'cancelled'
  recipient_count: number
  per_minute: number
  /** Mails per status (queued / sent / failed / skipped / cancelled). */
  progress: Record<string, number>
  locales: string[]
  created_by: string | null
  started_at: string | null
  dispatched_at: string | null
  finished_at: string | null
  cancelled_at: string | null
  /** Detail only: the copy as it was when sending started. */
  content_snapshot?: Record<string, { subject: string; body: string }>
}

// ── Feedback ─────────────────────────────────────────────────────────────────

/** `GET /feedback/summary`: what the sidebar badge and the page's tabs count. */
export interface AdminFeedbackSummary {
  pending: number
  awaiting: number
}
/** One reply in `GET /feedback/{id}`. */
export interface AdminFeedbackReply {
  id: number
  is_staff: boolean
  user_id: number | null
  psnid: string | null
  avatar_url: string | null
  content: string
  images: MediaImage[]
  ip_address: string | null
  created_at: string
}
/** `GET /feedback/{id}`; list rows carry the fields up to `last_activity_at`. */
export interface AdminFeedbackDetail {
  id: number
  type: string
  status: string
  visibility: 'pending' | 'public' | 'hidden'
  author: 'user' | 'guest'
  user_id: number | null
  psnid: string | null
  guest_name: string | null
  content: string
  images: MediaImage[]
  reply_count: number
  has_staff_reply: boolean
  awaiting_reply: boolean
  ip_address: string | null
  created_at: string
  last_activity_at: string
  user?: { id: number, psnid: string, avatar_url: string | null, country: string | null, trophy_level: number | null } | null
  notifies_author?: boolean
  user_agent?: string | null
  context?: Partial<Record<'page_url' | 'screen' | 'viewport' | 'locale' | 'timezone', string>> | null
  reviewed_by?: string | null
  reviewed_at?: string | null
  replies?: AdminFeedbackReply[]
}

// ── Trophy tips ──────────────────────────────────────────────────────────────

/** The fields of a Tip the console can edit. */
export interface AdminTipFields {
  content: string
  language: string
  has_spoiler: boolean
  missable: boolean | null
}
/** `GET /tips/{id}`; list rows carry everything but `user`. */
export interface AdminTipDetail extends AdminTipFields {
  id: number
  trophy_id: number
  trophy_set_id: number | null
  user_id: number | null
  psnid: string | null
  avatar_url: string | null
  vote_up_count: number
  vote_down_count: number
  /** The formats `<RichContent>` renders; the API writes new tips as Markdown. */
  content_type: 'markdown' | 'html'
  created_at: string
  updated_at: string
  trophy: { id: number, name: string, icon_url: string, type: string } | null
  trophy_set: { id: number, name: string, icon_url: string, platform: string[] } | null
  user?: { id: number, psnid: string, avatar_url: string | null, country: string | null, trophy_level: number | null, tip_count: number, tip_vote_count: number } | null
}

// ── Trophy sets ──────────────────────────────────────────────────────────────

export interface TrophyCountsRecord {
  bronze: number
  silver: number
  gold: number
  platinum: number
}
/** `GET /trophy-sets` row. */
export interface AdminTrophySet {
  id: number
  np_communication_id: string
  name: string
  icon_url: string | null
  platform: string[]
  version: string
  np_service_name: string
  defined_trophies: TrophyCountsRecord | null
  has_trophy_groups: boolean
  owners: number
  /** Region & edition tags, comma-joined codes such as `AS,JP,D` (TROPHY_SET_REGIONS); `null` when unset. */
  region: string | null
  game_id: number | null
  /** The game link was set (or cleared) by an admin; automatic matching leaves it alone. */
  game_link_manual: boolean
  created_at: string | null
  updated_at: string | null
}
export type AdminOverrideTarget = 'set' | 'group' | 'trophy'
export type AdminOverrideField = 'name' | 'detail' | 'icon_url'
/** A manual edit kept on top of PSN data; `upstream_value` is PSN's latest value. */
export interface AdminTrophySetOverride {
  target: AdminOverrideTarget
  /** 0 for the set itself, otherwise the group / trophy `id`. */
  target_id: number
  field: AdminOverrideField
  /** `''` is the default language. */
  language_code: string
  value: string
  upstream_value: string | null
  /** The uploaded image of an icon override; `null` for text overrides. */
  media: MediaImage | null
  user_id: number | null
  updated_at: string | null
}
export interface AdminTrophyGroupRow {
  id: number
  psn_group_id: string
  name: string | null
  detail: string | null
  icon_url: string | null
  defined_trophies: TrophyCountsRecord | null
}
export interface AdminTrophyRow {
  id: number
  psn_trophy_id: number
  psn_group_id: string
  type: string
  name: string | null
  detail?: string | null
  icon_url: string | null
  is_hidden: boolean
}
/** Another trophy set, as stack-related fields name it. */
export interface AdminTrophySetRef {
  id: number
  platform: string[]
  region: string | null
}
/**
 * One manual (unofficial) translation as the editor's tabs show it. A translation
 * is stored once, on its host set, and used by the sets ticked for it in the
 * host's stack (docs/api/admin/trophy-sets/manual-translations.md).
 */
export interface AdminManualTranslationSummary {
  language_code: string
  name: string
  /** Title, groups and trophies with a translated name, out of `total` (counted on the host). */
  translated: number
  total: number
  /** The set the translation is stored on; `null` if it has just gone. */
  host?: AdminTrophySetRef | null
  is_host?: boolean
  /** Shown for this set: this set is the host, or the host is still in its stack. */
  applies?: boolean
  /** A set in the stack now has an official translation in this language; the front pages use that one instead. */
  taken_over: boolean
  /** The set with that official translation. */
  taken_over_by?: AdminTrophySetRef | null
  /** Sets ticked to use the translation, the host included. */
  target_count?: number
  updated_at: string | null
}
/** A set the manual translation can be ticked for: the host and its stack, plus stale ticks. */
export interface AdminManualTarget extends AdminTrophySetRef {
  np_communication_id: string
  owners: number
  is_host: boolean
  checked: boolean
  /** In the host's stack; a stale tick (`false`) is kept but does nothing until the stack is back. */
  in_stack: boolean
  /** `other_manual`: the set already uses another manual translation in this language from the stack. */
  blocked: 'other_manual' | null
}
export interface AdminManualTranslationRow {
  id: number
  name: string
  detail: string | null
}
/** `GET|PUT /trophy-sets/{id}/manual-translations/{language}`; only translated groups / trophies are listed. */
export interface AdminManualTranslation {
  language_code: string
  name: string
  detail: string | null
  host?: AdminTrophySetRef | null
  is_host?: boolean
  applies?: boolean
  taken_over: boolean
  taken_over_by?: AdminTrophySetRef | null
  updated_at: string | null
  targets?: AdminManualTarget[]
  groups: AdminManualTranslationRow[]
  trophies: AdminManualTranslationRow[]
  /** Every manual translation's progress, returned by PUT. */
  manual_translations?: AdminManualTranslationSummary[]
}
/** A set in the same stack (same game, identical trophies), as the stack card lists it. */
export interface AdminStackSet extends AdminTrophySetRef {
  np_communication_id: string
  name: string
  owners: number
  default_language: string | null
}
export interface AdminStackMember extends AdminStackSet {
  official_languages: string[]
  /** Manual translations hosted on that set. */
  manual_languages: string[]
}
/**
 * Why a set of the same game is not in the stack: `structure` different trophies,
 * `excluded` that set is excluded, `pending` a signature is not computed yet,
 * `same` identical trophies but this set is excluded.
 */
export type AdminStackOtherReason = 'structure' | 'excluded' | 'pending' | 'same'
export interface AdminStackOther extends AdminStackSet {
  reason: AdminStackOtherReason
}
/** `stack` of the detail (docs/api/admin/trophy-sets/stack.md). */
export interface AdminTrophySetStack {
  /** `ok` (an empty `members` means no other version), `excluded`, `no_game` (no game linked), `pending` (signature not computed yet). */
  status: 'ok' | 'excluded' | 'no_game' | 'pending'
  excluded: boolean
  members: AdminStackMember[]
  others: AdminStackOther[]
  /** Official languages the front pages borrow from the stack, and from which set. */
  borrowed_languages: { language_code: string, from_trophy_set: AdminTrophySetRef }[]
}
/** `GET /trophy-stacks` row: one stack of two or more sets (docs/api/admin/trophy-stacks). */
export interface AdminTrophyStackRow {
  /** The set to open the stack with: the one with the most owners. */
  id: number
  game: { id: number, name: string | null, cover: MediaImage | null }
  set_count: number
  /** Owners of all its sets together. */
  owners: number
  defined_trophies: TrophyCountsRecord | null
  icon_url: string | null
  /** Official languages of any of its sets, in PSN order. */
  languages: string[]
  manual_languages: string[]
  members: (AdminTrophySetRef & {
    np_communication_id: string
    name: string
    owners: number
    default_language: string | null
    official_languages: string[]
  })[]
}
/** Where a set's front page gets one language from, in the stack viewer. */
export interface AdminStackLanguageCell {
  source: 'official' | 'manual'
  is_default: boolean
  /** Borrowed from this stacked set; `null` for the set's own. */
  from_trophy_set_id: number | null
  /** The set a manual translation is stored on. */
  host_set_id: number | null
}
/** `GET /trophy-stacks/{id}`: a stack as a whole, `{id}` being any of its sets. */
export interface AdminTrophyStackDetail {
  trophy_set_id: number
  status: AdminTrophySetStack['status']
  excluded: boolean
  structure_signature: string | null
  game: { id: number, name: string | null, cover: MediaImage | null } | null
  members: (AdminStackMember & {
    icon_url: string | null
    version: string
    defined_trophies: TrophyCountsRecord | null
    tip_count: number
    updated_at: string | null
  })[]
  /** Every language shown by any set; `cells` follow `members`, `null` where the set lacks it. */
  languages: { language_code: string, cells: (AdminStackLanguageCell | null)[] }[]
  /** Manual translations hosted on its sets, and the sets ticked for each. */
  manual_translations: {
    language_code: string
    name: string
    host: AdminTrophySetRef
    targets: number[]
    taken_over_by: AdminTrophySetRef | null
    updated_at: string | null
  }[]
  /** All tips on its sets, and how many the front pages show (one per user per trophy across the stack). */
  tips: { total: number, shown: number }
  others: AdminStackOther[]
}
/** `GET /trophy-sets/{id}`; list rows carry everything but the fields below. Texts are in `language`. */
export interface AdminTrophySetDetail extends AdminTrophySet {
  detail?: string | null
  default_language?: string | null
  /** The default language was picked in the admin; later translation fetches keep it (docs/api/admin/trophy-sets/default-language.md). */
  default_language_manual?: boolean
  /** PSN languages the default language can be set to: those without a separate official translation, in PSN order. */
  default_language_candidates?: string[]
  /** `''` is the default language. */
  language?: string
  languages?: { language_code: string, psn_language: string | null, is_default: boolean }[]
  /** Languages PSN lacks, translated by hand (docs/api/admin/trophy-sets/manual-translations.md). */
  manual_translations?: AdminManualTranslationSummary[]
  /** Titles in every official language, and the game's other sets they can be saved to as well. */
  titles?: { languages: AdminTitleLanguage[], game_sets: AdminTitleGameSet[] }
  /** Versions with identical trophies that share translations and tips with this set. */
  stack?: AdminTrophySetStack
  game?: { id: number, name: string, cover: MediaImage | null } | null
  groups?: AdminTrophyGroupRow[]
  trophies?: AdminTrophyRow[]
  overrides?: AdminTrophySetOverride[]
}
export interface AdminTitleLanguage {
  /** `''` is the default language. */
  language_code: string
  psn_language: string | null
  is_default: boolean
  name: string | null
  /** PSN's title; the same as `name` when nobody changed it. */
  upstream_name: string | null
  overridden: boolean
}
/** Another set of the same game, with its official titles by PSN language (its default language included). */
export interface AdminTitleGameSet extends AdminTrophySetRef {
  np_communication_id: string
  name: string
  icon_url: string | null
  owners: number
  default_language: string | null
  titles: Record<string, string | null>
}
/** `PUT /trophy-sets/{id}/titles` (docs/api/admin/trophy-sets/titles.md). */
export interface AdminTrophySetTitlesResult {
  saved: number
  reverted: number
  /** Per set; `skipped` are the languages (PSN codes) it has no official title in. */
  sets: { id: number, saved: number, reverted: number, skipped: string[] }[]
  trophy_set: AdminTrophySetDetail
}
/** `PUT /trophy-sets/{id}/overrides`. */
export interface AdminTrophySetOverrideResult {
  saved: number
  reverted: number
  trophy_set: AdminTrophySetDetail
}
export interface AdminTrophySetRowChanges {
  added: number
  updated: number
  icon_updated: number
}
/** `POST /trophy-sets/{id}/refresh`. */
export interface AdminTrophySetRefresh {
  changes: { trophy_set: string[], groups: AdminTrophySetRowChanges, trophies: AdminTrophySetRowChanges }
  /** Fields PSN changed that stay as the manual value. */
  overridden?: Pick<AdminTrophySetOverride, 'target' | 'target_id' | 'field' | 'language_code' | 'value' | 'upstream_value'>[]
  localization_queued: boolean
  trophy_set: AdminTrophySetDetail
}

// ── System settings ──────────────────────────────────────────────────────────

/** One editable setting from `GET /settings`. Database values win over env. */
export interface SystemSettingItem {
  key: string
  label: string
  description: string | null
  type: 'string' | 'integer' | 'boolean'
  /** Stored encrypted; `value` is always null, only `is_set` tells. */
  secret: boolean
  /** The env var it falls back to, for display. */
  env: string | null
  is_set: boolean
  /** Where the effective value comes from; `default` is the definition's own default. */
  source: 'database' | 'env' | 'default' | null
  value: string | number | boolean | null
  /** Allowed values for a select; empty for free input. */
  options: { value: string; label: string }[]
  /** Whether clearing the database value still leaves an env value. */
  env_is_set: boolean
  /** The definition's default, used when neither database nor env has a value. */
  default: string | number | boolean | null
  updated_at: string | null
}
export interface SystemSettingGroup {
  key: string
  label: string
  description: string
  items: SystemSettingItem[]
}
export interface SystemSettingsResponse {
  groups: SystemSettingGroup[]
}
/** `PATCH /settings`: the keys that actually changed, plus the fresh list. */
export interface SystemSettingsUpdate extends SystemSettingsResponse {
  changed: string[]
}

// ── Series ───────────────────────────────────────────────────────────────────

export type AdminSeriesStatus = 'draft' | 'published' | 'hidden'
export type AdminSeriesReviewReason = 'large' | 'overlap' | 'new_stage'

/** `GET /admin/series` row and `PATCH /admin/series/{id}` result. */
export interface AdminSeriesSummary {
  id: number
  name: string
  /** 16:9 cover set by an admin; `null` means the stage icons are used. */
  cover: MediaImage | null
  status: AdminSeriesStatus
  source: 'igdb' | 'manual'
  igdb_collection_id: number | null
  auto_update: boolean
  needs_review: boolean
  review_reason: AdminSeriesReviewReason | null
  covers: string[]
  stage_count: number
  side_count: number
  trophy_set_count: number
  popularity: number
  first_year: number | null
  last_year: number | null
  /** Bumped by every full save; sent back with the next one. */
  revision: number
  admin_edited_at: string | null
  created_at: string | null
  updated_at: string | null
}

/** A trophy set as the series editor shows it. */
export interface AdminSeriesSet {
  id: number
  np_communication_id: string
  name: string
  platform: string[]
  region: string | null
  icon_url: string | null
  defined_trophies: Record<string, number> | null
  owners: number
  game_id: number | null
}

export interface AdminSeriesStage {
  id: number
  position: number
  kind: 'main' | 'side'
  label: string | null
  game_id: number | null
  game_name: string | null
  igdb_root_id: number | null
  release_date: string | null
  source: 'auto' | 'manual'
  entries: { source: 'auto' | 'manual'; trophy_set: AdminSeriesSet }[]
}

/**
 * What a review flag is based on, worked out from the current data:
 * `overlap` lists the series that contain most of this one's works (empty once
 * the flag is out of date); `large` carries the stage limit it went over.
 */
export type AdminSeriesReviewDetail =
  | { works: number; containers: { id: number; name: string; works: number; shared: number }[] }
  | { threshold: number }

/** `GET /admin/series/{id}`. */
export interface AdminSeriesDetail extends AdminSeriesSummary {
  description: string | null
  merged_into_id: number | null
  review_detail: AdminSeriesReviewDetail | null
  translations: { language_code: string; name: string }[]
  stages: AdminSeriesStage[]
  exclusions: { trophy_set_id: number | null; game_id: number | null }[]
}

export interface AdminSeriesSuggestion {
  trophy_set: AdminSeriesSet
  /** The stage holding its siblings or look-alikes; `null` for excluded sets. */
  stage_id: number | null
}

/** `GET /admin/series/{id}/suggestions`. */
export interface AdminSeriesSuggestions {
  same_game: AdminSeriesSuggestion[]
  similar_name: AdminSeriesSuggestion[]
  excluded: AdminSeriesSuggestion[]
}

/** `GET /admin/series/search`. */
export interface AdminSeriesSearch {
  trophy_sets: AdminSeriesSet[]
  games: { id: number; name: string | null; first_release_date: string | null; trophy_sets: AdminSeriesSet[] }[]
}

// ── Games ────────────────────────────────────────────────────────────────────

export type AdminReleasePrecision = 'day' | 'month' | 'quarter' | 'year'
/** Fields IGDB refreshes write; a field an admin changed is locked against them. */
export type AdminGameLockedField = 'releases' | 'first_release_date' | 'summary' | 'aliases'

export interface AdminGameRelease {
  platform: string
  region: string
  release_date: string | null
  date_precision: AdminReleasePrecision
  status: string | null
}

/** `GET /games` row. */
export interface AdminGameSummary {
  id: number
  name: string
  cover: MediaImage | null
  first_release_date: string | null
  first_release_precision: AdminReleasePrecision | null
  platforms: string[]
  trophy_set_count: number
  locked_fields: AdminGameLockedField[]
  igdb_id: string | null
  created_by_user_id: number | null
  updated_at: string | null
}

export interface AdminGameTrophySet {
  id: number
  np_communication_id: string
  name: string
  icon_url: string | null
  platform: string[]
  owners: number
  game_link_manual: boolean
}

/** `GET /games/{id}`. */
export interface AdminGameDetail {
  id: number
  name: string
  summary: string | null
  /** Falls back to the IGDB original (`id: null`) until it is copied locally. */
  cover: MediaImage | null
  /** Where the local cover came from; `null` while there is none yet. */
  cover_source: 'igdb' | 'upload' | 'url' | 'legacy' | null
  /** The IGDB original; refreshes keep it current. */
  cover_source_url: string | null
  first_release_date: string | null
  first_release_precision: AdminReleasePrecision | null
  platforms: string[]
  translations: { language_code: string, name: string, summary: string | null }[]
  aliases: string[]
  releases: AdminGameRelease[]
  sources: { source: string, external_id: string, url: string | null, synced_at: string | null }[]
  locked_fields: AdminGameLockedField[]
  revision: number
  created_by_user_id: number | null
  created_at: string | null
  updated_at: string | null
  trophy_sets: AdminGameTrophySet[]
  /** What IGDB has now, to compare locked fields with; `null` before the first refresh. */
  igdb: { summary: string | null, aliases: string[], releases: AdminGameRelease[] } | null
}

export interface AdminPlatform {
  code: string
  name: string
  abbreviation: string | null
}

/** `GET /games/igdb/search` row. */
export interface AdminIgdbSearchResult {
  igdb_id: number
  name: string
  url: string | null
  first_release_date: string | null
  cover_url: string | null
  platforms: string[]
  imported_game_id: number | null
}

// ── PSN connection (`/admin/psn`) ────────────────────────────────────────────

export type AdminPsnAccountState = 'unconfigured' | 'authenticating' | 'ready' | 'degraded' | 'npsso_invalid' | 'failed'

/** One PSN service account. The npsso itself is never returned, only its fingerprint. */
export interface AdminPsnAccount {
  id: number
  label: string
  /** The bridge that uses it; its npsso goes there only. Chosen when adding it or replacing the npsso. */
  psn_bridge_id: number
  bridge_name: string | null
  is_enabled: boolean
  npsso_set: boolean
  npsso_fingerprint: string | null
  npsso_updated_at: string | null
  /** Estimated from when it was set; Sony offers no way to ask. `npsso_valid=false` is what counts. */
  npsso_expected_to_expire_at: string | null
  npsso_valid: boolean | null
  npsso_checked_at: string | null
  psn_account_id: string | null
  psn_online_id: string | null
  state: AdminPsnAccountState | null
  state_reason: string | null
  logged_in_at: string | null
  session_expires_at: string | null
  last_error: string | null
  last_error_at: string | null
  checked_at: string | null
  /** Something a person has to do (npsso rejected, about to expire, can't sign in); null when fine. */
  problem: string | null
  /** Same PSN account as another entry (adds no capacity). Only while the bridge is reachable. */
  duplicate_of: number | null
  /** Rate-limit headroom per lane. Only while the bridge is reachable. */
  lanes: Record<string, { available: number; inFlight: number; cooldownUntil: string | null }> | null
  created_at: string | null
}

/** A PSN error record's kind (API: PsnErrorKind); `PSN_ERROR_KINDS` has the labels and colours. */
export type AdminPsnErrorKind = 'not_found' | 'local_limit' | 'unavailable' | 'sony_limit' | 'upstream' | 'recovered' | 'other'

/** One call the bridge made to Sony for a request, as the bridge reports it. */
export interface AdminPsnErrorAttempt {
  at: string
  endpoint: string
  url: string
  accountId: number
  attempt: number
  status: number | null
  sonyCode: number | string | null
  message: string | null
  referenceId: string | null
  durationMs: number
  /** `ok`, or the failure: not_found, rate_limited, upstream_error, timeout, network, token_rejected… */
  outcome: string
}

/** A bridge request that was not a clean 200 (GET /admin/psn/errors). */
export interface AdminPsnError {
  id: number
  psn_bridge_id: number
  bridge_name: string | null
  occurred_at: string
  kind: AdminPsnErrorKind
  route: string
  path: string
  priority: string | null
  /** What the bridge answered; 200 when it recovered. */
  status: number
  code: string | null
  message: string | null
  upstream_status: number | null
  retry_after_ms: number | null
  duration_ms: number
  request_id: string
  attempts: AdminPsnErrorAttempt[]
}

export interface AdminPsnErrorListMeta {
  page: number
  per_page: number
  total: number
  last_page: number
  /** Records per kind for the same range, bar and search, whatever the kind filter. */
  kinds: Record<AdminPsnErrorKind, number>
}

/** GET /admin/psn/errors/chart: per-bucket counts by kind. */
export interface AdminPsnErrorChart {
  range: '48h' | '7d' | '14d'
  bucket_hours: number
  from: string
  to: string
  buckets: { from: string; to: string; counts: Partial<Record<AdminPsnErrorKind, number>> }[]
}

export interface AdminPsnBridge {
  reachable: boolean
  /** Why not, when unreachable. */
  error?: string | null
  version?: string | null
  /** `bearer` on a bridge elsewhere (token required), `none` on this machine's. */
  auth?: 'bearer' | 'none' | null
  started_at?: string | null
  uptime_seconds?: number | null
  ready?: boolean
  upstream_healthy?: boolean
  config?: { source?: 'artisan' | 'push' | 'file' | string | null; loaded: boolean; loaded_at: string | null; last_error: string | null; in_sync: boolean }
  waiting?: Record<string, number>
  breakers?: Record<string, { state: string; consecutiveFailures: number; openUntil: string | null; openedAt: string | null }>
  /** Cumulative since the bridge started. */
  counters?: Record<string, number>
  timings?: Record<string, { count: number; totalMs: number; maxMs: number; avgMs: number }>
}

/** One bridge instance: this machine's (`is_local`) or one deployed elsewhere. */
export interface AdminPsnBridgeNode {
  id: number
  name: string
  /** https origin of a bridge elsewhere; null for this machine's (its address comes from the env). */
  url: string | null
  is_local: boolean
  is_enabled: boolean
  /** The token itself is shown once, when added or regenerated. */
  token_fingerprint: string | null
  account_count: number
  /** Just failed as a whole; requests go to the other bridges first until it recovers. */
  marked_down: boolean
  /** The last scheduled check (every minute). `reachable` null = never checked. */
  snapshot: {
    version: string | null
    reachable: boolean | null
    ready: boolean | null
    upstream_healthy: boolean | null
    last_error: string | null
    checked_at: string | null
  }
  /** Live state; null when not asked (right after adding). */
  status: AdminPsnBridge | null
  created_at: string | null
}

export interface AdminPsnOverview {
  bridges: AdminPsnBridgeNode[]
  /** This machine's bridge, as before there were several. */
  bridge: AdminPsnBridge
  accounts: AdminPsnAccount[]
  npsso_lifetime_days: number
}

/** Answer to adding a bridge or regenerating its token; `token` appears only here. */
export interface AdminPsnBridgeSaved {
  bridge: AdminPsnBridgeNode
  token?: string
}

/** POST /admin/psn/reload */
export interface AdminPsnReload {
  bridge_reloaded: boolean
  ready: boolean
  bridges: Record<string, { reloaded: boolean; ready: boolean }>
}

/** Answer to adding / changing / verifying an account. */
export interface AdminPsnSaved {
  /** False: saved, but the bridge was unreachable; the scheduled check will catch up. */
  bridge_reloaded: boolean
  account: AdminPsnAccount
}


// ── Save transfers ───────────────────────────────────────────────────────────

export type AdminSaveTransferTier = 'instant' | 'partial' | 'retrigger'
export type AdminSaveTransferStatus = 'published' | 'candidate' | 'hidden'
export type AdminSaveTransferSource = 'detected' | 'admin'
export type AdminSaveTransferSupport = 'confirmed' | 'weak' | 'none' | 'insufficient'
export type AdminSaveTransferLockedField = 'status' | 'to_ps5' | 'to_ps4'

/** A note left by the weekly check; `suggestion` is what the data says the tiers should be. */
export interface AdminSaveTransferWarning {
  code: 'direction_mismatch' | 'no_evidence' | 'evidence_dropped' | 'unmatched'
  suggestion?: Partial<Record<'to_ps5' | 'to_ps4', AdminSaveTransferTier>>
}

/** One direction's evidence from the weekly check (`save-transfer:detect`). */
export interface AdminSaveTransferEvidence {
  /** `null` for a `retrigger` direction: left to admins, not checked (counts are 0). */
  support: AdminSaveTransferSupport | null
  tier: AdminSaveTransferTier | null
  /** Platinum holders of the receiving side who also played the other generation (with trophy times). */
  cross: number
  /** Of them, who had a burst on the receiving side after playing the other generation first. */
  transfer: number
  /** Of those, whose platinum popped in the burst. */
  instant: number
  rate: number
  control: number
  control_rate: number | null
  share_median: number | null
  gap_median_hours: number | null
}

/** `GET /admin/save-transfers` item. */
export interface AdminSaveTransferSummary {
  id: number
  /** Admin-set title; `null` means the lead list's name is shown. */
  title: string | null
  display_title: string | null
  icon_url: string | null
  game: { id: number; name: string } | null
  to_ps5: AdminSaveTransferTier | null
  to_ps4: AdminSaveTransferTier | null
  status: AdminSaveTransferStatus
  source: AdminSaveTransferSource
  support: AdminSaveTransferSupport | null
  to_ps5_support: AdminSaveTransferSupport | null
  to_ps4_support: AdminSaveTransferSupport | null
  transfer_players: number
  popularity: number
  flags: string[]
  verified: boolean
  locked_fields: AdminSaveTransferLockedField[]
  warnings: AdminSaveTransferWarning[]
  set_counts: { ps4: number; ps5: number }
  revision: number
  scanned_at: string | null
  published_at: string | null
  admin_edited_at: string | null
  created_at: string | null
  updated_at: string | null
}

export interface AdminSaveTransferMember {
  trophy_set_id: number
  generation: 'ps4' | 'ps5'
  /** `auto`: added by the weekly check (removing it leaves a marker so it isn't re-added); `manual`: by an admin or the import. */
  origin: 'auto' | 'manual'
  /** Set when an admin removed an automatic member. */
  removed_at: string | null
  evidence: { cross: number; sampled: number; transfer: number; instant: number; control: number; control_bursts: number } | null
  /** Play Check skips this set because of the entry. */
  excluded: boolean
  trophy_set: {
    id: number
    np_communication_id: string
    name: string
    platform: string[]
    region: string | null
    icon_url: string | null
    owners: number
    platinum_achievers: number
    game_id: number | null
  } | null
  play_model: { status: string; current: boolean; reference_count: number; burst_rate: number; built_at: string } | null
}

/** `GET /admin/save-transfers/:id`. */
export interface AdminSaveTransferDetail extends AdminSaveTransferSummary {
  notes: Partial<Record<string, string>>
  evidence: (Record<'to_ps5' | 'to_ps4', AdminSaveTransferEvidence> & { computed_at?: string }) | null
  verified_at: string | null
  verified_by_user_id: number | null
  members: AdminSaveTransferMember[]
}

/**
 * A Sony endpoint the PSN query page can call alone (GET /admin/psn/query). `key` is the
 * bridge's name for it; `url` is the Sony address, parameters in braces; `budgets` are the
 * bridge limit groups it spends (user and search are the tight ones).
 */
export interface AdminPsnQueryEndpoint {
  key:
    | 'search'
    | 'profile'
    | 'legacyRegion'
    | 'identity'
    | 'trophySummary'
    | 'trophyTitles'
    | 'earnedTrophies'
    | 'trophyGroups'
    | 'titleTrophies'
  /** Which Sony API it belongs to; the page groups by it: search, userProfile, trophy · users, trophy · titles. */
  group: string
  method: 'GET' | 'POST'
  url: string
  budgets: string[]
  params: AdminPsnQueryParam[]
}

/** Named as Sony names them. `accountId` also takes a PSN ID the site knows. */
export type AdminPsnQueryParam = 'onlineId' | 'accountId' | 'npCommunicationId' | 'npServiceName' | 'language' | 'limit' | 'offset'

export interface AdminPsnQueryMeta {
  endpoints: AdminPsnQueryEndpoint[]
  bridges: { id: number; name: string; is_local: boolean; is_enabled: boolean }[]
}

/** One query's answer (POST /admin/psn/query): Sony's response as it came through the bridge, and the calls made for it. */
export interface AdminPsnQueryResult {
  endpoint: AdminPsnQueryEndpoint['key']
  path: string
  query: Record<string, string | number>
  bridge: { id: number; name: string }
  /** Set when `accountId` was a PSN ID, swapped for its account_id from the site's records. */
  resolved: { psnid: string; account_id: string } | null
  /** null when the bridge could not be reached (see transport_error). */
  status: number | null
  duration_ms: number
  request_id: string | null
  body: Record<string, any> | null
  upstream: AdminPsnErrorAttempt[]
  transport_error: string | null
}

