// Запуск из корня курса: node --test practice/foundations/w4-04-ex1/example/discount.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cartDiscount, discount } from './discount.mjs';

test('от 1000 рублей скидка 5 %, от 5000 — 10 %', () => {
  assert.equal(discount(200_000), 10_000);
  assert.equal(discount(1_000_000), 100_000);
});

test('скидка начинается ровно на границе', () => {
  assert.equal(discount(99_999), 0);
  assert.equal(discount(100_000), 5_000);
  assert.equal(discount(499_999), 25_000);
  assert.equal(discount(500_000), 50_000);
});

test('неверная сумма — ошибка, а не ноль', () => {
  assert.throws(() => discount(-1), { name: 'RangeError' });
  assert.throws(() => discount(10.5), /целым/);
});

test('скидка корзины запрашивает корзину нужного пользователя', async () => {
  const asked = [];
  const loadCart = async id => { asked.push(id); return { total: 100_000 }; };

  assert.equal(await cartDiscount(loadCart, 7), 5_000);
  assert.deepEqual(asked, [7]);
});

test('отказ загрузки доходит до вызывающего кода', async () => {
  const loadCart = async () => { throw new Error('Нет связи'); };
  await assert.rejects(cartDiscount(loadCart, 7), /Нет связи/);
});
