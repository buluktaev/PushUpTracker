const MAX_BODY_BYTES = 8 * 1024

// Next.js не ограничивает тело запроса в route handlers. Слишком большое, битое
// или не объект — пустой объект: дальше сработает обычная проверка полей.
export async function readJson(request: Request): Promise<Record<string, unknown>> {
  const reader = request.body?.getReader()
  if (!reader) return {}

  const decoder = new TextDecoder()
  let text = ''
  let total = 0
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    total += part.value.byteLength
    if (total > MAX_BODY_BYTES) {
      await reader.cancel()
      return {}
    }
    text += decoder.decode(part.value, { stream: true })
  }

  try {
    const value: unknown = JSON.parse(text + decoder.decode())
    return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}
