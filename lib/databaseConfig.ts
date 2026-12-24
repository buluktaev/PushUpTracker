// sslmode из строки подключения перекрывает настройку ssl, а sslmode=no-verify принимает
// любой сертификат. Поэтому убираем его и для внешней базы проверяем сертификат всегда.
export function databaseConfig(connectionString: string | undefined, ca: string | undefined) {
  if (!connectionString) return {}

  const url = new URL(connectionString)
  for (const name of ['sslmode', 'ssl', 'uselibpqcompat']) url.searchParams.delete(name)
  const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)

  return {
    connectionString: url.toString(),
    ssl: isLocal ? false : { rejectUnauthorized: true, ca: ca?.replace(/\\n/g, '\n') || undefined },
  }
}
