interface RateLimitEntry {
  attempts: number
  resetAt: number // ms timestamp
}

const MAX_ENTRIES = 10_000

// Singleton — живёт в памяти процесса Node.js
const store = new Map<string, RateLimitEntry>()

export interface RateLimitResult {
  allowed: boolean
  attemptsLeft: number
  retryAfter: number | null // unix ms timestamp когда сбросится лимит
}

function makeRoom(now: number) {
  if (store.size < MAX_ENTRIES) return
  store.forEach((entry, key) => {
    if (entry.resetAt <= now) store.delete(key)
  })
  const oldest = store.keys().next()
  if (store.size >= MAX_ENTRIES && !oldest.done) store.delete(oldest.value)
}

export function checkRateLimit(key: string, max: number, windowMs: number): RateLimitResult {
  const now = Date.now()
  const entry = store.get(key)

  if (!entry || entry.resetAt <= now) {
    store.delete(key)
    makeRoom(now)
    store.set(key, { attempts: 1, resetAt: now + windowMs })
    return { allowed: true, attemptsLeft: max - 1, retryAfter: null }
  }

  if (entry.attempts >= max) {
    return { allowed: false, attemptsLeft: 0, retryAfter: entry.resetAt }
  }

  entry.attempts += 1
  return { allowed: true, attemptsLeft: max - entry.attempts, retryAfter: null }
}

const EMAIL_WINDOW_MS = 15 * 60 * 1000

// Строгий лимит — на пару «адрес клиента + почта»: по одной почте чужой человек мог бы
// закрыть владельцу восстановление пароля.
export function checkEmailRateLimit(ip: string, email: string, scope: string): RateLimitResult {
  const address = email.toLowerCase()
  const byClient = checkRateLimit(`email-ip:${ip}`, 10, EMAIL_WINDOW_MS)
  if (!byClient.allowed) return byClient
  const byPair = checkRateLimit(`${scope}:${ip}:${address}`, 3, EMAIL_WINDOW_MS)
  if (!byPair.allowed) return byPair
  const byEmail = checkRateLimit(`${scope}:${address}`, 10, EMAIL_WINDOW_MS)
  return byEmail.allowed ? byPair : byEmail
}
