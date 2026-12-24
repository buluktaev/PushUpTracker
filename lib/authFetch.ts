import { checkRateLimit } from '@/lib/rateLimit'
import { limitedFetch } from '@/lib/limitedFetch'

// Обновление сессии идёт в Supabase с адреса сервера, и лимит там общий на всех посетителей:
// поддельными cookie один клиент исчерпал бы его и разлогинил остальных.
export function createAuthFetch(ip: string) {
  let rateLimited = false

  return {
    // При отказе по лимиту supabase-js удаляет cookie сессии, хотя она действительна
    keepSession: () => rateLimited,
    async fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
      const url = input instanceof Request ? input.url : String(input)
      const isRefresh = url.includes('grant_type=refresh_token')
      const response =
        isRefresh && !checkRateLimit(`refresh:${ip}`, 30, 60_000).allowed
          ? Response.json({ code: 'over_request_rate_limit', message: 'Too many refreshes' }, { status: 429 })
          : await limitedFetch(input, init)
      if (isRefresh && response.status === 429) rateLimited = true
      return response
    },
  }
}
