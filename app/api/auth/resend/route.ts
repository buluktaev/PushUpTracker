import { NextResponse } from 'next/server'
import { hideAccountStatus } from '@/lib/authEmail'
import { clientIp } from '@/lib/clientIp'
import { isEmail } from '@/lib/email'
import { checkEmailRateLimit } from '@/lib/rateLimit'
import { readJson } from '@/lib/readJson'
import { createClient } from '@/lib/supabase-server'

export async function POST(request: Request) {
  const payload = await readJson(request)
  const email = typeof payload.email === 'string' ? payload.email.trim() : ''

  if (!isEmail(email)) {
    return NextResponse.json({ error: 'email обязателен' }, { status: 400 })
  }

  const limit = checkEmailRateLimit(clientIp(request.headers), email, 'signup-resend')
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
  const { error } = await supabase.auth.resend({
    type: 'signup',
    email,
  })

  if (error && !hideAccountStatus(error)) {
    return NextResponse.json({ error: 'ошибка отправки' }, { status: 500 })
  }

  return NextResponse.json({
    ok: true,
    attemptsLeft: limit.attemptsLeft,
  })
}
