// Левую часть X-Forwarded-For присылает сам клиент, верить можно только адресам, которые дописали
// свои прокси. TRUSTED_PROXY_COUNT — сколько их стоит перед приложением.
export function clientIp(headers: Headers): string {
  const hops = Math.max(1, Number.parseInt(process.env.TRUSTED_PROXY_COUNT ?? '', 10) || 1)
  const chain = (headers.get('x-forwarded-for') ?? '').split(',').map(ip => ip.trim()).filter(Boolean)
  return (chain.at(-hops) ?? 'unknown').slice(0, 64)
}
