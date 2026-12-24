'use client'

import { Suspense, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import AuthThemeSync from '@/components/AuthThemeSync'
import Button from '@/components/Button'
import Icon from '@/components/Icon'
import { createClient } from '@/lib/supabase-client'

function ConfirmContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [loading, setLoading] = useState(false)
  const [currentEmail, setCurrentEmail] = useState('')
  const confirmErrorMessage = 'Ссылка некорректна, уже была использована или её срок действия истёк'
  const tokenHash = searchParams.get('token_hash')
  const isValidLink = Boolean(tokenHash) && searchParams.get('type') === 'email'
  const [error, setError] = useState(isValidLink ? '' : confirmErrorMessage)

  useEffect(() => {
    void createClient().auth.getSession().then(({ data }) => setCurrentEmail(data.session?.user.email ?? ''))
  }, [])

  // Только по нажатию: ссылка входит в аккаунт того, кто её получил, и прислать её может кто угодно
  async function confirm() {
    if (!tokenHash) return
    setLoading(true)
    try {
      const supabase = createClient()
      const { data, error: otpError } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type: 'email',
      })
      if (otpError || !data.user) throw new Error(confirmErrorMessage)

      const profileRes = await fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })

      if (!profileRes.ok) {
        const payload = await profileRes.json().catch(() => ({}))
        if (!String(payload.error || '').includes('Unique')) {
          throw new Error(payload.error || 'Ошибка сохранения профиля')
        }
      }

      router.push('/welcome')
      router.refresh()
    } catch {
      setError(confirmErrorMessage)
    }
  }

  const isError = Boolean(error)
  const shellWidth = 'w-[400px] app-mobile:w-[calc(100%-32px)]'
    const topPadding = isError ? 'pt-[387px] app-mobile:pt-[343px]' : 'pt-[418px] app-mobile:pt-[374px]'

  return (
    <main className="flex min-h-dvh flex-col bg-[var(--bg-surface)]">
      <AuthThemeSync />
      <div className={`mx-auto ${shellWidth} ${topPadding}`}>
        <div className={`${shellWidth} flex flex-col items-start gap-2`}>
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center bg-[var(--accent-default)] text-[var(--text-on-accent)]">
              <Icon name="fitness" size={16} />
            </div>
            <span className="text-[12px] font-normal leading-[18px] tracking-[0] text-[var(--text-secondary)]">
              Selecty Wellness
            </span>
          </div>

          <div className="flex flex-col items-start">
            <h1 className="text-[24px] font-medium leading-[32px] tracking-[0] text-[var(--text-primary)]">
              {isError ? 'ошибка' : 'подтвердите почту'}
            </h1>

            {isError ? (
              <div className="h-[54px] pt-[8px]">
                <p className="text-[14px] font-normal leading-[22px] tracking-[0] text-[var(--text-secondary)]">
                  {error}
                </p>
              </div>
            ) : (
              <p className="pt-[8px] text-[14px] font-normal leading-[22px] tracking-[0] text-[var(--text-secondary)]">
                {currentEmail
                  ? `Сейчас вы вошли как ${currentEmail}. Ссылка откроет аккаунт, для которого её отправили. Если вы не регистрировались, закройте страницу.`
                  : 'Нажмите кнопку, если вы только что зарегистрировались. Если нет, закройте страницу.'}
              </p>
            )}
          </div>
          {isError ? null : (
            <div className="w-full pt-[16px]">
              <Button onClick={confirm} loading={loading}>подтвердить почту</Button>
            </div>
          )}
        </div>
      </div>
    </main>
  )
}

export default function ConfirmPage() {
  return (
    <Suspense fallback={null}>
      <ConfirmContent />
    </Suspense>
  )
}
