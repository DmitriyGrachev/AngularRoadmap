const RATE = 0.012;

/** Копейки → рубли для показа. */
export function rub(kopecks) {
  return `${(kopecks / 100).toFixed(2)} ₽`;
}

export function usd(kopecks) {
  return `${(kopecks / 100 * RATE).toFixed(2)} $`;
}
