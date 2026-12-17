import type { UseFetchOptions } from '#app'
import type { ApiMeta, ApiSuccess } from '~/types/api'
import { keepApiStatus } from '~/utils/ApiError'

/**
 * SSR-friendly, declarative data fetching for the PSRay API.
 *
 * Wraps Nuxt's `useFetch` with our configured `$api` client, so it inherits
 * auth and `X-Request-Id`, while gaining
 * SSR hydration dedup, payload transfer, caching keys, `refresh()`, and the
 * reactive `{ data, pending, error, status }` refs.
 *
 * Use this in `<script setup>` / page setup for data the page renders.
 * For mutations and event handlers (login, submit, delete) use `useApi()`.
 *
 * `error` is a Nuxt error carrying the API's HTTP status as `statusCode`, not an
 * {@link ApiError}: check the status, not `instanceof`.
 *
 * By default it unwraps to the `data` payload. Need pagination `meta`? Use
 * {@link useApiFetchRaw}, which keeps the full `{ data, meta }` envelope.
 *
 * ```ts
 * const { data: user, pending, error, refresh } = useApiFetch<User>('/users/1')
 *
 * // reactive url re-fetches when `id` changes:
 * const { data } = useApiFetch<User>(() => `/users/${id.value}`)
 * ```
 */
export function useApiFetch<T>(
  url: string | (() => string),
  options?: UseFetchOptions<ApiSuccess<T>, T>,
) {
  return useFetch(url, {
    $fetch: pageFetch(),
    transform: (res: ApiSuccess<T>) => res.data,
    ...options,
    watch: withLanguageWatch(options?.watch),
  })
}

/**
 * Like {@link useApiFetch} but resolves `data` to the full `{ data, meta }`
 * envelope — use when the page needs pagination/total `meta`.
 *
 * ```ts
 * const { data } = useApiFetchRaw<User[]>('/users', { query: { page } })
 * // data.value?.data -> User[]   data.value?.meta?.total -> number
 * ```
 */
export function useApiFetchRaw<T, M = ApiMeta>(
  url: string | (() => string),
  options?: UseFetchOptions<ApiSuccess<T, M>>,
) {
  return useFetch(url, {
    $fetch: pageFetch(),
    ...options,
    watch: withLanguageWatch(options?.watch),
  })
}

/** The `$api` client for `useFetch`, keeping the API's status (see {@link keepApiStatus}). */
function pageFetch() {
  const { $api } = useNuxtApp()
  return ((request, options) => keepApiStatus($api(request, options))) as typeof $fetch
}

/**
 * Add the translation order to a fetch's watch sources. Responses are picked
 * by the `Accept-Language` the API plugin sends (trophy-language preference,
 * then interface language), so data fetches again when either changes, unless
 * the caller turned watching off.
 */
function withLanguageWatch<W>(watch: W[] | false | undefined) {
  if (watch === false) return false
  return [...(watch ?? []), usePreferences().acceptLanguage]
}
