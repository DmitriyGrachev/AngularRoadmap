import { type Browser, expect, type Page, test } from '@playwright/test';
import { endSessions, mode, reset } from './server';

const CARD = '/issues/ISS-032';

async function open(page: Page, login = 'olga'): Promise<Page> {
  await page.goto(CARD);
  const form = page.getByRole('main');
  await form.getByLabel('Логин').fill(login);
  await form.getByLabel('Пароль').fill(`${login}123`);
  await form.getByRole('button', { name: 'Войти' }).click();
  await expect(page.locator('.comments-empty')).toBeVisible();
  return page;
}

/** Человек за своим компьютером: свои cookie, своя память страницы. */
const person = async (browser: Browser, login: string) => open(await (await browser.newContext()).newPage(), login);

const field = (page: Page) => page.locator('.comment-form [name=comment]');
const send = (page: Page) => page.locator('.comment-form button').click();
const texts = (page: Page) => page.locator('.comment-text');

test.beforeEach(({ request }) => reset(request));

test('Иван отвечает, пока Ольга печатает: ответ появился, её текст цел', async ({ browser }) => {
  const olga = await person(browser, 'olga'), ivan = await person(browser, 'ivan');
  await field(olga).pressSequentially('Начала ');
  await field(ivan).fill('Уже чиню.');
  await send(ivan);
  await expect(texts(olga)).toHaveText(['Уже чиню.']);
  // Печатаем туда, где стоит фокус: второй раз на поле человек не нажимает.
  await olga.keyboard.type('и закончила');
  await expect(field(olga)).toHaveValue('Начала и закончила');
});

test('ответ потерялся, и повтор не создаёт второго комментария', async ({ page, request }) => {
  await open(page);
  await mode(request, 'LOST');
  await field(page).fill('Проверю вечером.');
  await send(page);
  await expect(page.locator('.comment-form .unknown')).toBeVisible();
  await mode(request, 'NORMAL');
  await send(page);
  await expect(field(page)).toHaveValue('');
  await page.reload();
  await expect(texts(page)).toHaveText(['Проверю вечером.']);
});

test('вход закончился, пока человек печатал, и комментарий всё равно записан', async ({ page, request }) => {
  await open(page);
  await field(page).fill('Думала двадцать минут.');
  await endSessions(request);
  await send(page);
  await page.locator('dialog [name=password]').fill('olga123');
  await page.locator('dialog .enter').click();
  await expect(texts(page)).toHaveText(['Думала двадцать минут.']);
  await page.reload();
  await expect(texts(page)).toHaveText(['Думала двадцать минут.']);
});

test('написать и удалить можно без мыши', async ({ page }) => {
  page.on('dialog', dialog => dialog.accept());
  await open(page);
  await field(page).focus();
  await page.keyboard.type('С клавиатуры');
  await page.keyboard.press('Control+Enter');
  await expect(texts(page)).toHaveText(['С клавиатуры']);
  // Фокус остался в поле, кнопка удаления — прямо перед ним.
  await page.keyboard.press('Shift+Tab');
  await expect(page.locator('.remove-comment')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(texts(page)).toHaveCount(0);
  await expect(page.locator('.comments :focus')).toHaveCount(1);
});

test.describe('телефон', () => {
  test.use({ viewport: { width: 360, height: 640 } });

  test('длинная ссылка не раздвигает страницу', async ({ page }) => {
    await open(page);
    await field(page).fill(`Журнал здесь: https://logs.example.com/${'a1b2c3'.repeat(30)}`);
    await send(page);
    await expect(texts(page)).toContainText(['Журнал здесь']);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  });
});
