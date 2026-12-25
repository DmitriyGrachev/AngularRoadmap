// Готовый файл: два теста, с которых стоит начать чтение. Свои пишите в tracker.spec.ts.
import { expect, test } from '@playwright/test';
import { reset } from './server';

test.beforeEach(({ request }) => reset(request));

test('кто не вошёл, видит страницу входа', async ({ page }) => {
  await page.goto('/issues/ISS-032');
  await expect(page).toHaveTitle('Вход');
  await expect(page.locator('.user')).toHaveCount(0);
});

test('заявку находят по номеру', async ({ page }) => {
  await page.goto('/issues');
  // Поля с такими же подписями есть и в закрытом окне «Вход закончился», поэтому ищем внутри main.
  const main = page.getByRole('main');
  await main.getByLabel('Логин').fill('ivan');
  await main.getByLabel('Пароль').fill('ivan123');
  await main.getByRole('button', { name: 'Войти' }).click();

  await main.getByLabel('Поиск').fill('iss-004');
  await expect(main.locator('.found')).toHaveText('1 заявка');
  await expect(page).toHaveURL('/issues?q=iss-004');
});
