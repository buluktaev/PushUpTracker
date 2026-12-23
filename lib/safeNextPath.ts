// Только пути внутри сайта: браузер читает «//host» и «/\host» как чужой адрес и выбрасывает \t\r\n
export function safeNextPath(raw: string | null): string {
  if (!raw || !/^\/(?![/\\])/.test(raw) || /[\u0000-\u001f]/.test(raw)) return '/'
  return raw
}
