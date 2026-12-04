/**
 * Shared types for the PSRay API response envelope.
 * See backend "API Response Standard": every endpoint returns a consistent
 * JSON envelope plus a real HTTP status code.
 */

/** Stable, machine-readable error codes from the backend `ErrorCode` enum.
 *  Known values get autocomplete; any other string is still allowed. */
export type ErrorCode =
  | 'VALIDATION_FAILED'
  | 'UNAUTHENTICATED'
  | 'INVALID_CREDENTIALS'
  | 'ACCOUNT_TERMINATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'USER_NOT_FOUND'
  // Profile pages: a terminated account (410), trophies not public (403).
  | 'USER_BANNED'
  | 'PROFILE_NOT_PUBLIC'
  | 'PSN_LEVEL_TOO_LOW'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR'
  // Account settings — email change (send-code / confirm) flow.
  | 'EMAIL_ALREADY_USED'
  | 'TOO_MANY_REQUESTS'
  | 'EMAIL_SEND_FAILED'
  | 'VERIFICATION_CODE_INVALID'
  | 'VERIFICATION_CODE_EXPIRED'
  // Registration (send-code + PSN-profile verification).
  | 'ALREADY_REGISTERED'
  | 'PSN_PROFILE_FAILED'
  // Asking PSN live (sync requests): PSN is rate limiting the site; `retry_after` says for how long.
  | 'PSN_RATE_LIMITED'
  // Feedback: missing, or pending / hidden and the viewer isn't its author.
  | 'FEEDBACK_NOT_FOUND'
  // Series: missing or unpublished; the admin editor's save lost a race (stale revision).
  | 'SERIES_NOT_FOUND'
  | 'SERIES_CONFLICT'
  // Save transfers (admin): missing entry; the editor's save lost a race (stale revision).
  | 'SAVE_TRANSFER_NOT_FOUND'
  | 'SAVE_TRANSFER_CONFLICT'
  // Game screenshots: missing or someone else's; the owner's count or storage limit reached.
  | 'SCREENSHOT_NOT_FOUND'
  | 'SCREENSHOT_QUOTA_EXCEEDED'
  // Play check: the player has no public game records on the site yet.
  | 'NO_GAME_RECORDS'
  // eslint-disable-next-line @typescript-eslint/ban-types
  | (string & {})

/** Field-level error detail (e.g. validation failures). */
export interface ApiErrorDetail {
  field: string
  message: string
}

/** The `error` object inside an error envelope. */
export interface ApiErrorBody {
  code: ErrorCode
  message: string
  details?: ApiErrorDetail[]
  /** Seconds until a retry can work, when the server knows (also the `Retry-After` header). */
  retry_after?: number
}

/** Full error envelope body. */
export interface ApiErrorEnvelope {
  error: ApiErrorBody
  request_id?: string
}

/** Success envelope. `meta` is optional (e.g. pagination). */
export interface ApiSuccess<T = unknown, M = ApiMeta> {
  data: T
  meta?: M
}

/** Common pagination meta. Extend/override per endpoint as needed. */
export interface ApiMeta {
  page?: number
  total?: number
  [key: string]: unknown
}
