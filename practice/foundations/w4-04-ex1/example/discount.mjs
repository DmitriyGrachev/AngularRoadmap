/** Скидка: от 1000 ₽ — 5 %, от 5000 ₽ — 10 %. Сумма в копейках, результат — целое число копеек. */
export function discount(total) {
  if (!Number.isInteger(total) || total < 0) throw new RangeError('Сумма должна быть целым неотрицательным числом');
  if (total >= 500_000) return Math.round(total * 0.1);
  if (total >= 100_000) return Math.round(total * 0.05);
  return 0;
}

/** Загружает корзину и считает скидку. loadCart возвращает Promise. */
export async function cartDiscount(loadCart, userId) {
  const cart = await loadCart(userId);
  return discount(cart.total);
}
