export const MAX_AUTH_RESPONSE_BYTES = 64 * 1024

// Метаданные профиля меняют и напрямую через Supabase, а сессия целиком уходит в cookie:
// мегабайтный ответ вешает сервер. 413 вместо исключения, чтобы supabase-js не повторял запрос.
export async function limitedFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const response = await fetch(input, init)
  if (!response.body) return response

  const reader = response.body.getReader()
  const chunks: Uint8Array<ArrayBuffer>[] = []
  let total = 0
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    total += part.value.byteLength
    if (total > MAX_AUTH_RESPONSE_BYTES) {
      await reader.cancel()
      return Response.json({ code: 'session_too_large', message: 'Auth response is too large' }, { status: 413 })
    }
    chunks.push(part.value)
  }

  const { status, statusText, headers } = response
  return new Response(new Blob(chunks), { status, statusText, headers })
}
