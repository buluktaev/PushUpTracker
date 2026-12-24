import assert from 'node:assert/strict'
import { test } from 'node:test'
import { clientIp } from './clientIp.ts'
import { databaseConfig } from './databaseConfig.ts'
import { isEmail } from './email.ts'
import { checkEmailRateLimit, checkRateLimit } from './rateLimit.ts'
import { readJson } from './readJson.ts'
import { isRecoverySession } from './recoverySession.ts'
import { isPlausibleSession } from './sessionLimits.ts'

test('почта: обычные адреса проходят, длинная строка не вешает проверку', () => {
  for (const ok of ['a@b.co', 'имя.фамилия+x@mail.example.com']) assert.ok(isEmail(ok), ok)
  for (const bad of ['', 'a@b', 'a@.b', 'a@b.', 'a@b..c', 'a b@c.d', `a@${'.'.repeat(1_000_000)}@`]) assert.ok(!isEmail(bad))
})

test('тело запроса: предел размера, битое и не объект дают пустой объект', async () => {
  const post = (body: string) => new Request('http://x', { method: 'POST', body })
  assert.deepEqual(await readJson(post('{"имя":"тест"}')), { имя: 'тест' })
  for (const body of ['', '{', 'null', '1', JSON.stringify({ a: 'x'.repeat(10_000) })]) assert.deepEqual(await readJson(post(body)), {})
})

test('адрес клиента берётся у своего прокси, а не из присланного заголовка', () => {
  assert.equal(clientIp(new Headers({ 'x-forwarded-for': 'подделка'.replace(/./g, '1') + ', 5.5.5.5' })), '5.5.5.5')
  assert.equal(clientIp(new Headers()), 'unknown')
})

test('чужие запросы не закрывают владельцу восстановление пароля', () => {
  for (let i = 0; i < 5; i += 1) checkEmailRateLimit('6.6.6.6', 'victim@a.b', 'reset')
  assert.equal(checkEmailRateLimit('6.6.6.6', 'victim@a.b', 'reset').allowed, false)
  assert.equal(checkEmailRateLimit('7.7.7.7', 'victim@a.b', 'reset').allowed, true)
})

test('лимит переживает переполнение хранилища и сбрасывается по времени', async () => {
  for (let i = 0; i < 20_000; i += 1) checkRateLimit(`k${i}`, 1, 60_000)
  assert.equal(checkRateLimit('k19999', 1, 60_000).allowed, false)
  checkRateLimit('short', 1, 5)
  await new Promise(resolve => setTimeout(resolve, 10))
  assert.equal(checkRateLimit('short', 1, 5).allowed, true)
})

test('внешняя база: сертификат проверяется, даже если в строке no-verify', () => {
  const remote = databaseConfig('postgresql://u:p%40@db.example.com:5432/x?sslmode=no-verify', 'A\\nB')
  assert.deepEqual(remote.ssl, { rejectUnauthorized: true, ca: 'A\nB' })
  assert.equal(remote.connectionString, 'postgresql://u:p%40@db.example.com:5432/x')
  assert.equal(databaseConfig('postgresql://localhost/x', undefined).ssl, false)
  assert.deepEqual(databaseConfig(undefined, undefined), {})
})

test('новый пароль — только по свежей ссылке из письма', () => {
  const now = Date.now()
  const token = (...amr: unknown[]) => `h.${Buffer.from(JSON.stringify({ amr })).toString('base64url')}.s`
  const at = (method: string, minutesAgo: number) => ({ method, timestamp: Math.floor(now / 1000) - minutesAgo * 60 })
  assert.ok(isRecoverySession(token(at('recovery', 1)), now))
  assert.ok(isRecoverySession(token(at('otp', 1)), now))
  assert.ok(!isRecoverySession(token(at('password', 1)), now))
  assert.ok(!isRecoverySession(token(at('otp', 120)), now))
  assert.ok(!isRecoverySession(token(), now))
  assert.ok(!isRecoverySession('мусор', now))
})

test('невозможные результаты тренировки отклоняются', () => {
  assert.ok(isPlausibleSession('reps', 30, 60, 300))
  assert.ok(isPlausibleSession('reps', 1, 0, 2))
  assert.ok(isPlausibleSession('hold', 60, 61, 120))
  assert.ok(!isPlausibleSession('reps', 10_000, 1, 300))
  assert.ok(!isPlausibleSession('reps', 10_000, 5000, 300))
  assert.ok(!isPlausibleSession('hold', 120, 60, 300))
})
