const MAX_AUTH_RESPONSE_BYTES = 64 * 1024

// Метаданные профиля меняют и напрямую через Supabase, а сессия целиком уходит в cookie:
// мегабайтный ответ вешает сервер. 413 вместо исключения, чтобы supabase-js не повторял запрос.
export async function limitedFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const response = await fetch(input, init)
  const { byteLength } = await response.clone().arrayBuffer()
  if (byteLength <= MAX_AUTH_RESPONSE_BYTES) return response
  return Response.json({ code: 'session_too_large', message: 'Auth response is too large' }, { status: 413 })
}
