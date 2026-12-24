const MAX_EMAIL_LENGTH = 254
// Точка исключена из частей домена: иначе разбор строки «a@......@» занимает квадратичное время
const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/

export function isEmail(value: string): boolean {
  return value.length <= MAX_EMAIL_LENGTH && EMAIL_PATTERN.test(value)
}
