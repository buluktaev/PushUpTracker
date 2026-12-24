const MAX_AGE_SECONDS = 60 * 60

// Способ входа Supabase пишет в поле amr токена. По ссылке из письма можно задать новый пароль,
// по обычному входу с паролем — нет, иначе хватит минуты за чужим открытым браузером.
export function isRecoverySession(accessToken: string, now = Date.now()): boolean {
  try {
    const payload = accessToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const { amr } = JSON.parse(atob(payload)) as { amr?: Array<{ method: string; timestamp: number }> }
    return (
      Array.isArray(amr) &&
      amr.length > 0 &&
      amr.every(({ method, timestamp }) => method !== 'password' && now / 1000 - timestamp < MAX_AGE_SECONDS)
    )
  } catch {
    return false
  }
}
