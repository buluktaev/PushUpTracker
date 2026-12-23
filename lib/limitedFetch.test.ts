import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, test } from 'node:test'
import { gzipSync } from 'node:zlib'
import { limitedFetch } from './limitedFetch.ts'

let sent = 0
const server = createServer((req, res) => {
  if (req.url === '/empty') return void res.writeHead(204).end()
  if (req.url === '/gzip') return void res.writeHead(401, { 'content-encoding': 'gzip', 'x-test': '1' }).end(gzipSync('{"ok":true}'))
  const chunk = Buffer.alloc(64 * 1024)
  const push = () => {
    while (!res.destroyed && sent < 200 * 1024 * 1024) {
      sent += chunk.length
      if (!res.write(chunk)) return void res.once('drain', push)
    }
    res.end()
  }
  push()
})
await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
after(() => server.close())

test('обычный ответ доходит без изменений', async () => {
  const response = await limitedFetch(`${base}/gzip`)
  assert.equal(response.status, 401)
  assert.equal(response.headers.get('x-test'), '1')
  assert.deepEqual(await response.json(), { ok: true })
  assert.equal((await limitedFetch(`${base}/empty`)).status, 204)
})

test('огромный ответ обрывается, а не читается целиком', async () => {
  assert.equal((await limitedFetch(`${base}/huge`)).status, 413)
  assert.ok(sent < 20 * 1024 * 1024, `сервер успел отправить ${sent} байт`)
})
