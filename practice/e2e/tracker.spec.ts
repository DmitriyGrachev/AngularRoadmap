import { expect, test } from '@playwright/test';
import { reset } from './server';

test.beforeEach(({ request }) => reset(request));

// TODO: по тесту на каждое обещание из README.md. fixme значит «ещё не написан»: такой тест Playwright пропускает.
test.fixme('ссылка от коллеги открывается и для того, кто ещё не вошёл', async ({ page }) => {});

test.fixme('созданная заявка первая в списке, который уже открывали', async ({ page }) => {});

test.fixme('Иван меняет статус, и у Ольги он меняется сам', async ({ browser }) => {});

test.fixme('вход закончился посреди правки, и текст всё равно сохранён', async ({ page, request }) => {});

test.fixme('пока открыто окно входа, до формы не добраться', async ({ page, request }) => {});

test.fixme('с телефона можно создать заявку, и страница не ездит вбок', async ({ page }) => {});

test.fixme('браузер спрашивает перед закрытием вкладки, только если есть что терять', async ({ page }) => {});
