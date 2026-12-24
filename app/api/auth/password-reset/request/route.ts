import { NextResponse } from 'next/server'
import { hideAccountStatus } from '@/lib/authEmail'
import { clientIp } from '@/lib/clientIp'
import { isEmail } from '@/lib/email'
import { checkEmailRateLimit } from '@/lib/rateLimit'
import { readJson } from '@/lib/readJson'
import { createClient } from '@/lib/supabase-server'

function normalizePublicOrigin(raw: string | undefined) {
  if (!raw) return null

  try {
    return new URL(raw).origin
  } catch {
    return null
  }
}

function resolvePublicOrigin(request: Request) {
  const envOrigin = normalizePublicOrigin(process.env.APP_PUBLIC_URL)
  if (envOrigin) {
    return envOrigin
  }

  // Заголовки присылает клиент: в проде по ним нельзя строить ссылку сброса пароля
  if (process.env.NODE_ENV === 'production') {
    console.error('APP_PUBLIC_URL is not set: password reset falls back to the Supabase Site URL')
    return null
  }

  const forwardedHost = request.headers.get('x-forwarded-host')
  if (forwardedHost) {
    const forwardedProto = request.headers.get('x-forwarded-proto') ?? 'https'
    const host = forwardedHost.split(',')[0]?.trim()

    if (host) {
      const forwardedOrigin = normalizePublicOrigin(`${forwardedProto}://${host}`)
      if (forwardedOrigin) {
        return forwardedOrigin
      }
    }
  }

  return new URL(request.url).origin
}

export async function POST(request: Request) {
  const payload = await readJson(request)
  const email = typeof payload.email === 'string' ? payload.email.trim() : ''

  if (!isEmail(email)) {
    return NextResponse.json({ error: 'email обязателен' }, { status: 400 })
  }

  const limit = checkEmailRateLimit(clientIp(request.headers), email, 'password-reset')
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: 'rate_limit',
        retryAfter: limit.retryAfter,
      },
      { status: 429 }
    )
  }

  const supabase = await createClient()
  const origin = resolvePublicOrigin(request)
  const { error } = await supabase.auth.resetPasswordForEmail(
    email,
    origin ? { redirectTo: `${origin}/reset-password` } : undefined
  )

  if (error && !hideAccountStatus(error)) {
    return NextResponse.json({ error: 'ошибка отправки' }, { status: 500 })
  }

  return NextResponse.json({
    ok: true,
    attemptsLeft: limit.attemptsLeft,
  })
}
