// Готовый файл: случайный ключ.
/** randomUUID есть только на https и localhost, а внутренние серверы часто живут на http. */
export function newKey(): string {
  if ('randomUUID' in crypto) return crypto.randomUUID();
  return Array.from((crypto as Crypto).getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
}
