import type { AuthError } from '@supabase/supabase-js'

// Для незнакомого адреса Supabase отвечает успехом, а отказы (частые письма, сбой почты) бывают
// только у существующих. Поэтому наружу такой отказ не показываем, иначе видно, у кого есть аккаунт.
export function hideAccountStatus(error: AuthError): boolean {
  const unavailable = !error.status || [502, 503, 504].includes(error.status)
  if (unavailable) return false
  console.error('Auth email was not sent', error.status, error.code)
  return true
}
