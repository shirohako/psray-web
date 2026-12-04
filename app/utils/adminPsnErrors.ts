import type { AdminPsnError, AdminPsnErrorKind } from '~/types/admin'

/**
 * The seven kinds a PSN error record falls into (the API's PsnErrorKind), in the
 * order they stack on the chart, bottom up. Colours are the reference categorical
 * palette in an order validated for colour-blind separation of neighbours
 * (dataviz validate_palette: worst adjacent CVD ΔE 8.3); "other" is the neutral grey.
 * The colour marks identity only: text next to it stays in the normal inks.
 */
export const PSN_ERROR_KINDS: readonly { value: AdminPsnErrorKind; label: string; hint: string; color: string }[] = [
  { value: 'not_found', label: '查无 / 不公开', hint: 'Sony 说没有这个用户或奖杯组（404），或奖杯、资料不公开（403）：是回答，不是故障', color: '#257de0' },
  { value: 'local_limit', label: '本地限流', hint: 'bridge 自己的额度用完，在队列里等到截止也没轮到，没有问 Sony（429）', color: '#f47230' },
  { value: 'unavailable', label: '无可用账号 / 熔断', hint: '没有可用的 PSN 账号，或 Sony 主机被熔断，bridge 直接拒绝（503）', color: '#00b894' },
  { value: 'sony_limit', label: 'Sony 限流', hint: 'Sony 回了 429：最终失败的，和换账号后恢复的', color: '#f2a600' },
  { value: 'upstream', label: 'Sony 故障 / 超时', hint: 'Sony 回了 5xx 或说不通的应答（502），或没在时限内答、连不上（504）', color: '#ec4647' },
  { value: 'recovered', label: '已恢复', hint: '中途出过错，重试或换备用接口后答了 200', color: '#008a17' },
  { value: 'other', label: '其它', hint: '请求本身有误、没有这个路由、bridge 内部错误', color: '#a3a3a3' },
]

export const PSN_ERROR_KIND = Object.fromEntries(PSN_ERROR_KINDS.map(kind => [kind.value, kind])) as Record<
  AdminPsnErrorKind,
  (typeof PSN_ERROR_KINDS)[number]
>

/** The chart's time ranges. */
export const PSN_ERROR_RANGES = [
  { value: '48h', label: '48 小时' },
  { value: '7d', label: '7 天' },
  { value: '14d', label: '14 天' },
] as const
export type PsnErrorRange = (typeof PSN_ERROR_RANGES)[number]['value']

/** What a bridge path was about, in words: "奖杯组 NPWR12345_00 · ja", "PSN ID foo", "用户 1234…". */
export function psnErrorSubject(path: string): string {
  const [pathname = '', search = ''] = path.split('?')
  const query = new URLSearchParams(search)
  const parts = pathname.split('/').filter(Boolean).map(part => decodeURIComponent(part))
  if (parts[1] === 'profiles' && parts[2]) return `PSN ID ${parts[2]}`
  if (parts[1] === 'trophy-sets' && parts[2]) {
    const lang = query.get('lang')
    return `奖杯组 ${parts[2]}${lang && lang !== 'default' ? ` · ${lang}` : ''}`
  }
  if (parts[1] === 'users' && parts[2]) {
    if (parts[3] === 'trophy-titles' && parts[4]) return `用户 ${parts[2]} · ${parts[4]}`
    if (parts[3] === 'trophy-titles') return `用户 ${parts[2]} 的游戏列表`
    return `用户 ${parts[2]}`
  }
  return pathname || path
}

/** How the request went at Sony, one step per attempt: "trophy2 404 → trophy 404". */
export function psnErrorRoute(error: AdminPsnError): string {
  if (error.attempts.length) {
    return error.attempts.map(attempt => `${attempt.endpoint} ${attempt.status ?? attempt.outcome}`).join(' → ')
  }
  if (error.kind === 'local_limit') return '没发给 Sony：额度用完，等到截止也没轮到'
  if (error.kind === 'unavailable') return '没发给 Sony：没有可用账号或主机被熔断'
  if (error.status === 200) return '—'
  return error.code === 'invalid_request' ? '请求被 bridge 拒绝（参数或路由不对）' : '没有发给 Sony'
}

/** The service accounts the request went through: "#1", "#1→#2". */
export function psnErrorAccounts(error: AdminPsnError): string {
  const ids: number[] = []
  for (const attempt of error.attempts) {
    if (ids[ids.length - 1] !== attempt.accountId) ids.push(attempt.accountId)
  }
  return ids.length ? ids.map(id => `#${id}`).join('→') : '—'
}

/** Local "MM-DD HH:mm" for chart ticks and bucket ranges. */
export function psnErrorTime(iso: string, withDate = true): string {
  const date = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`
  return withDate ? `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${time}` : time
}
