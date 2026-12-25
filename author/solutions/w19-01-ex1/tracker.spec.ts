import { type Browser, expect, type Page, test } from '@playwright/test';
import { endSessions, reset } from './server';

async function signIn(page: Page, login = 'olga'): Promise<void> {
  // Поля с такими же подписями есть и в закрытом окне «Вход закончился», поэтому ищем внутри main.
  const form = page.getByRole('main');
  await form.getByLabel('Логин').fill(login);
  await form.getByLabel('Пароль').fill(`${login}123`);
  await form.getByRole('button', { name: 'Войти' }).click();
  await expect(page.locator('.user')).toBeVisible();
}

/** Человек за своим компьютером: свои cookie, своя память страницы. */
async function person(browser: Browser, login: string, path: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto(path);
  await signIn(page, login);
  return page;
}

const row = (page: Page, text: string) => page.locator('.issue-row', { hasText: text });

test.beforeEach(({ request }) => reset(request));

test('ссылка от коллеги открывается и для того, кто ещё не вошёл', async ({ page }) => {
  await page.goto('/issues?status=IN_PROGRESS&sort=title');
  await signIn(page);
  await expect(page).toHaveURL('/issues?status=IN_PROGRESS&sort=title');
  await expect(page.locator('.found')).toHaveText('7 заявок');
  await expect(page.locator('[name=sort]')).toHaveValue('title');
});

test('созданная заявка первая в списке, который уже открывали', async ({ page }) => {
  await page.goto('/issues');
  await signIn(page);
  await expect(page.locator('.issue-row')).toHaveCount(10);
  await page.getByRole('link', { name: 'Новая заявка' }).click();
  await page.locator('#title').fill('Принтер на третьем этаже');
  await page.getByRole('button', { name: 'Создать' }).click();
  await expect(page.getByRole('heading', { name: 'Принтер на третьем этаже' })).toBeVisible();
  await page.locator('.back').click();
  await expect(page.locator('.issue-row').first()).toContainText('Принтер на третьем этаже');
});

test('Иван меняет статус, и у Ольги он меняется сам', async ({ browser }) => {
  const olga = await person(browser, 'olga', '/issues'), ivan = await person(browser, 'ivan', '/issues/ISS-032');
  await expect(row(olga, 'ISS-032')).toContainText('Открыта');
  await ivan.getByRole('button', { name: 'Закрыта' }).click();
  await expect(row(olga, 'ISS-032')).toContainText('Закрыта');
});

test('вход закончился посреди правки, и текст всё равно сохранён', async ({ page, request }) => {
  await page.goto('/issues/ISS-032/edit');
  await signIn(page);
  await page.locator('#description').fill('Двадцать минут работы.');
  await endSessions(request);
  await page.getByRole('button', { name: 'Сохранить' }).click();
  await page.locator('dialog [name=password]').fill('olga123');
  await page.locator('dialog .enter').click();
  await expect(page).toHaveURL('/issues/ISS-032');
  await page.reload();
  await expect(page.locator('main')).toContainText('Двадцать минут работы.');
});

test('пока открыто окно входа, до формы не добраться', async ({ page, request }) => {
  await page.goto('/issues/ISS-032/edit');
  await signIn(page);
  await page.locator('#description').fill('Набрано до того, как закончился вход.');
  await endSessions(request);
  await page.getByRole('button', { name: 'Сохранить' }).click();
  await expect(page.locator('dialog [name=password]')).toBeFocused();
  for (let step = 0; step < 8; step++) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement?.closest('main') === null), 'Tab вышел из окна в страницу').toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog')).toBeHidden();
  await expect(page.locator('#description')).toHaveValue('Набрано до того, как закончился вход.');
});

test.describe('телефон', () => {
  test.use({ viewport: { width: 360, height: 640 } });

  test('можно создать заявку, и страница не ездит вбок', async ({ page }) => {
    await page.goto('/issues/new');
    await signIn(page);
    await page.locator('#title').fill('Создана с телефона');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    await page.getByRole('button', { name: 'Создать' }).click();
    await expect(page.getByRole('heading', { name: 'Создана с телефона' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  });
});

test('браузер спрашивает перед закрытием вкладки, только если есть что терять', async ({ context }) => {
  const calm = await context.newPage(), questions: string[] = [];
  // Без этой строки Playwright сам согласился бы закрыть вкладку, и лишний вопрос остался бы незамеченным.
  calm.on('dialog', async dialog => { questions.push(dialog.type()); await dialog.accept(); });
  await calm.goto('/issues/ISS-032/edit');
  await signIn(calm);
  await calm.locator('#title').click();
  const closed = calm.waitForEvent('close');
  await calm.close({ runBeforeUnload: true });
  await closed;
  expect(questions).toEqual([]);

  const busy = await context.newPage();
  await busy.goto('/issues/ISS-032/edit');
  await busy.locator('#title').fill('Ещё не сохранено');
  const question = busy.waitForEvent('dialog');
  await busy.close({ runBeforeUnload: true });
  const dialog = await question;
  expect(dialog.type()).toBe('beforeunload');
  await dialog.dismiss();
  await expect(busy.locator('#title')).toHaveValue('Ещё не сохранено');
});
