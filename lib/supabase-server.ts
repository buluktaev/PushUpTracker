import { createServerClient } from '@supabase/ssr'
import { cookies, headers } from 'next/headers'
import { createAuthFetch } from '@/lib/authFetch'
import { clientIp } from '@/lib/clientIp'
import { cookieOptions } from '@/lib/supabase-cookies'

export async function createClient() {
  const cookieStore = await cookies()
  const authFetch = createAuthFetch(clientIp(await headers()))
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions,
      global: { fetch: authFetch.fetch },
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          if (authFetch.keepSession()) return
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // Server Component — cookies read-only, ignore
          }
        },
      },
    }
  )
}
