import { describe, expect, it } from 'vitest'
import { ApiError } from '~/utils/ApiError'

const envelope = (error: Record<string, unknown>) => ({ error, request_id: 'req-1' })

describe('ApiError.fromResponse', () => {
  it('reads the wait the server gives with PSN rate limiting', () => {
    const error = ApiError.fromResponse(503, envelope({ code: 'PSN_RATE_LIMITED', message: 'PSN is limiting…', retry_after: 43 }))

    expect(error.code).toBe('PSN_RATE_LIMITED')
    expect(error.retryAfter).toBe(43)
    expect(error.requestId).toBe('req-1')
  })

  it('has no wait when the server gives none, or something that is not a number', () => {
    expect(ApiError.fromResponse(503, envelope({ code: 'PSN_UNAVAILABLE', message: 'x' })).retryAfter).toBeUndefined()
    expect(ApiError.fromResponse(503, envelope({ code: 'PSN_RATE_LIMITED', message: 'x', retry_after: '60' })).retryAfter).toBeUndefined()
  })
})

describe('ApiError.retryAfterMinutes', () => {
  const minutes = (retryAfter?: number) => new ApiError({ code: 'PSN_RATE_LIMITED', message: 'x', status: 503, retryAfter }).retryAfterMinutes

  it('rounds the wait up to whole minutes, never below one', () => {
    expect(minutes(1)).toBe(1)
    expect(minutes(60)).toBe(1)
    expect(minutes(61)).toBe(2)
    expect(minutes(900)).toBe(15)
  })

  it('is undefined without a wait', () => {
    expect(minutes(undefined)).toBeUndefined()
    expect(minutes(0)).toBeUndefined()
  })
})
