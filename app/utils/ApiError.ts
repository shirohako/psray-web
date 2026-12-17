import type { ApiErrorBody, ApiErrorDetail, ApiErrorEnvelope, ErrorCode } from '~/types/api'

/**
 * Normalized API error thrown by the `$api` client for any non-2xx response.
 *
 * Branch on `code` (stable, machine-readable). `message` is safe to show to
 * users. `status` is the real HTTP status. `details` carries field-level
 * validation errors. `retryAfter` is how many seconds to wait before retrying,
 * when the server knows. `requestId` correlates with server logs.
 *
 * ```ts
 * try { await $api('/me') }
 * catch (e) {
 *   if (e instanceof ApiError && e.code === 'UNAUTHENTICATED') redirectToLogin()
 * }
 * ```
 */
export class ApiError extends Error {
  readonly code: ErrorCode
  readonly status: number
  readonly details?: ApiErrorDetail[]
  readonly retryAfter?: number
  readonly requestId?: string

  constructor(opts: {
    code: ErrorCode
    message: string
    status: number
    details?: ApiErrorDetail[]
    retryAfter?: number
    requestId?: string
  }) {
    super(opts.message)
    this.name = 'ApiError'
    this.code = opts.code
    this.status = opts.status
    this.details = opts.details
    this.retryAfter = opts.retryAfter
    this.requestId = opts.requestId
  }

  /** Build from a fetch response status + parsed body (best-effort). */
  static fromResponse(status: number, body: unknown): ApiError {
    const envelope = body as Partial<ApiErrorEnvelope> | undefined
    const err = envelope?.error as Partial<ApiErrorBody> | undefined
    return new ApiError({
      code: err?.code ?? 'INTERNAL_ERROR',
      message: err?.message ?? 'Request failed.',
      status,
      details: err?.details,
      retryAfter: typeof err?.retry_after === 'number' ? err.retry_after : undefined,
      requestId: envelope?.request_id,
    })
  }

  /**
   * Alias of {@link status} under the name h3's `createError()` and Nuxt's
   * `useFetch` error handling look for, so pages can forward a real HTTP status
   * instead of rendering a "not found" card at 200.
   */
  get statusCode(): number {
    return this.status
  }

  /**
   * {@link retryAfter} in whole minutes, rounded up and at least 1, for messages
   * like "try again in about 3 minutes". Undefined when the server gave no wait.
   */
  get retryAfterMinutes(): number | undefined {
    return this.retryAfter ? Math.max(1, Math.ceil(this.retryAfter / 60)) : undefined
  }

  /** True for field-level validation failures (has `details`). */
  get isValidation(): boolean {
    return this.code === 'VALIDATION_FAILED' || (this.details?.length ?? 0) > 0
  }

  /** Convenience: map validation details to `{ field: message }`. */
  fieldErrors(): Record<string, string> {
    const out: Record<string, string> = {}
    for (const d of this.details ?? []) out[d.field] = d.message
    return out
  }
}

/**
 * Pass a request through, turning an {@link ApiError} into a Nuxt error with
 * the same status. For requests a page renders from (`useFetch` /
 * `useAsyncData`); event handlers keep the ApiError, to branch on its `code`.
 *
 * In a production server render, Nuxt (since 4.7) replaces every error it
 * doesn't recognise with a bare 500, so as not to leak internals. Only
 * `createError()` errors and ofetch's own keep their status. An ApiError is
 * neither: without this, the API's 404 reaches the page as a 500. `nuxt dev`
 * skips the replacing, so it doesn't show there.
 */
export async function keepApiStatus<T>(request: Promise<T>): Promise<T> {
  try {
    return await request
  }
  catch (error) {
    throw error instanceof ApiError ? createError(error) : error
  }
}
