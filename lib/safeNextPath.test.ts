import assert from 'node:assert/strict'
import { test } from 'node:test'
import { safeNextPath } from './safeNextPath.ts'

test('внутренние пути сохраняются', () => {
  assert.equal(safeNextPath('/room/ABC234?tab=x'), '/room/ABC234?tab=x')
  assert.equal(safeNextPath('/'), '/')
})

test('чужие адреса заменяются на главную', () => {
  for (const raw of [null, '', 'https://evil.example', '//evil.example', '/\\evil.example', '/\t/evil.example', 'javascript:alert(1)']) {
    assert.equal(safeNextPath(raw), '/')
  }
})
