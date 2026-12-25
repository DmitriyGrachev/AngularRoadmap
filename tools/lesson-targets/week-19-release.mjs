// A new release behind an open tab, and failures nobody handled. The page is real, the server is played by the checks.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pageChecks, typeOf, until } from '../browser/page.mjs';
import { ok, same, target } from './define.mjs';

/** Release two is the same build with other hashes in the names of its files, so nothing of release one can be found any more. */
const renamed = text => text.replace(/-([A-Z0-9]{8})(?=\.js)/g, (_, hash) => `-${[...hash].reverse().join('')}`);

function shop(pages) {
  const state = {
    release: 1, online: true, crashes: [], asked: 0, opened: 0,
    /** Reports the page has tried to send, even without a connection. */
    tried: 0, kind: '', refusal: 500,
    /** The page comes from somebody's cache, old, with all the scripts it has ever loaded. */
    stale: false, cached: new Set(),
    /** Names of files the server does not have, whatever the release. */
    missing: /^$/,
    async answer(request, name) {
      const path = new URL(request.url()).pathname;
      if (path === '/api/crashes') state.tried += 1;
      if (!state.online) return 'abort';
      const page = path === '/index.html' || !/\.|^\/api\//.test(path), old = page && state.stale && request.resourceType() === 'document';
      if (path === '/api/crashes') { state.kind = request.headers()['content-type'] ?? 'нет'; state.crashes.push(JSON.parse(request.postData() ?? request.postDataBuffer()?.toString('utf8') ?? 'null')); return { status: 204 }; }
      if (path.startsWith('/api/')) return { status: state.refusal, headers: { 'X-Request-Id': '7f3a91c2' }, contentType: 'application/problem+json', body: JSON.stringify({ status: state.refusal }) };
      if (page) { if (request.resourceType() === 'document') state.opened += 1; else state.asked += 1; }
      if (page) return { contentType: typeOf('index.html'), body: renamedFor(old ? 1 : state.release, await readFile(join(pages, 'index.html'), 'utf8')) };
      if (state.missing.test(name)) return { status: 404 };
      if (!name.endsWith('.js') || name === 'compiler.js') return undefined;
      if (state.release === 1) state.cached.add(name);
      const release = state.stale && state.cached.has(name) ? 1 : state.release;
      const real = release === 1 ? name : renamed(name), text = await readFile(join(pages, real), 'utf8').catch(() => null);
      return text === null ? { status: 404 } : { contentType: typeOf(name), body: renamedFor(release, text) };
    },
  };
  return state;
}
const renamedFor = (release, text) => release === 1 ? text : renamed(text);

const opened = page => until('Касса не открылась: нет поля .note.', async () => await page.locator('.note').count() === 1, 15_000);
const heading = page => page.locator('h1').first().innerText().catch(() => '');
const scriptOf = page => page.evaluate(() => document.querySelector('script[src*="main-"]').getAttribute('src'));
const trouble = page => page.locator('.trouble');
const come = page => page.evaluate(() => {
  Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
});

const checks = {
  'old-tab': async (page, { host }) => {
    await opened(page);
    const before = await scriptOf(page);
    host.release = 2;
    await page.locator('.to-report').click();
    await until(async () => `Вышла новая версия, файлов прежней на сервере нет. Нажали «Отчёт за день», а на экране «${await heading(page)}» по адресу ${new URL(page.url()).pathname}. Откройте нужный адрес целиком: придёт новая версия, и отчёт откроется.`, async () => await heading(page) === 'Отчёт за день' && new URL(page.url()).pathname === '/report', 6000);
    ok(await scriptOf(page) !== before, 'Отчёт открылся, но версия осталась прежней.');
  },

  once: async (page, { host }) => {
    await opened(page);
    host.release = 2; host.stale = true;
    await page.locator('.to-report').click();
    await until(async () => `Прежний index.html застрял в кеше, и каждая перезагрузка приносит старую версию. Попробовали ${host.opened - 1} раз — остановитесь и покажите .trouble.`, async () => await trouble(page).count() === 1, 8000);
    ok(host.opened <= 3, `Страницу открывали заново ${host.opened - 1} раз. Хватит одного: дальше это бесконечный круг.`);
    ok(host.opened > 1, 'Вышла новая версия, а страницу не попробовали открыть заново.');
  },

  offline: async (page, { host }) => {
    await opened(page);
    await page.locator('.note').fill('Без лука');
    host.online = false;
    await page.locator('.to-report').click();
    await until('Связи нет, страница отчёта не загрузилась. Человек видит, что ничего не произошло: нужен .trouble (сигнал trouble).', async () => await trouble(page).count() === 1);
    ok(/связ/i.test(await trouble(page).innerText()), `Связи нет, а в .trouble: «${await trouble(page).innerText()}». Скажите, что дело в связи.`);
    same(await page.locator('.note').inputValue().catch(() => 'страница открыта заново'), 'Без лука', 'Набранное, когда нет связи');
    host.online = true;
    await page.locator('.again').click();
    await until(async () => `Связь появилась, нажали «Попробовать ещё раз», а на экране «${await heading(page)}».`, async () => await heading(page) === 'Отчёт за день');
    same(await trouble(page).count(), 0, 'Сообщений .trouble после удачи');
  },

  'same-release': async (page, { host }) => {
    await opened(page);
    await page.locator('.note').fill('Без лука');
    host.missing = /^report-page/;
    await page.locator('.to-report').click();
    await until('Версия на сервере та же, а файл не загрузился. Нужен .trouble.', async () => await trouble(page).count() === 1);
    same(host.opened, 1, 'Версия та же: открывать страницу заново незачем, набранное пропадёт. Сколько раз её открыли');
    ok(!/связ/i.test(await trouble(page).innerText()), 'Сервер отвечает, а .trouble говорит о связи.');
    same(await page.locator('.newer').count(), 0, 'Сообщений о новой версии, когда её нет');
  },

  notice: async (page, { host }) => {
    await opened(page);
    await page.locator('.note').fill('Без лука');
    await come(page);
    await until('Человек вернулся на вкладку, а сервер не спросили, та ли ещё версия. Возвращение — это visibilitychange и document.visibilityState === \'visible\'.', async () => host.asked > 0, 4000);
    await page.waitForTimeout(200);
    same(await page.locator('.newer').count(), 0, 'Версия прежняя: сообщений .newer');
    host.release = 2;
    await page.evaluate(() => { const real = Date.now; Date.now = () => real() + 3_600_000; });
    await come(page);
    await until('Прошёл час, вышла новая версия, человек вернулся на вкладку. Нужен сигнал newer.', async () => await page.locator('.newer').count() === 1, 4000);
    same(await page.locator('.note').inputValue(), 'Без лука', 'Новая версия — не повод обновлять страницу без спроса. Набранное');
    const before = host.opened;
    await page.locator('.update').click();
    await until('Нажали «Обновить», а страница не открылась заново.', async () => host.opened === before + 1);
  },

  seldom: async (page, { host }) => {
    await opened(page);
    for (let turn = 0; turn < 6; turn++) { await come(page); await page.waitForTimeout(60); }
    same(host.asked, 1, 'За секунду вкладку показали шесть раз. Сервер спрашивают не чаще раза в минуту, запросов');
  },

  fresh: [async (page, { host }) => {
    await opened(page);
    await come(page);
    await until('Человек вернулся на вкладку, а сервер не спросили о версии.', async () => host.asked > 0, 4000);
    const modes = await page.evaluate(() => window.asked);
    ok(modes.some(({ cache }) => ['no-store', 'no-cache', 'reload'].includes(cache)), 'Версию спрашивают мимо кеша: { cache: \'no-store\' }. Иначе браузер ответит сам и всегда «та же».');
  }, { prepare: page => page.addInitScript(() => { window.asked = []; const original = window.fetch; window.fetch = (input, options) => { window.asked.push({ url: String(input?.url ?? input), cache: options?.cache ?? input?.cache }); return original(input, options); }; }) }],

  crash: async (page, { host, problems }) => {
    await opened(page);
    const release = /main-([A-Z0-9]{8})/.exec(await scriptOf(page))[1];
    await page.locator('.in-handler').click();
    await until('В обработчике случилась ошибка, а POST /api/crashes не ушёл.', async () => host.crashes.length === 1, 4000);
    const [crash] = host.crashes;
    ok(/^application\/json/.test(host.kind), `Content-Type у отчёта: ${host.kind}. Spring прочитает его, только если это application/json: оберните текст в Blob и укажите type.`);
    ok(/TypeError/.test(crash?.message ?? ''), `В отчёте нужны имя и текст ошибки, а в message: «${crash?.message}».`);
    ok(/inHandler|main-/.test(crash.stack ?? ''), 'В stack нет места, где всё случилось.');
    same({ where: crash.where, release: crash.release }, { where: '/', release }, 'Где и в какой версии');
    ok(problems.some(text => /TypeError/.test(text)), 'Ошибку больше не видно в консоли. Разработчик должен видеть её как раньше: console.error.');
    await page.locator('.in-promise').click();
    await until('Promise отвергнут, никто его не ждал. Отчёта об этом нет.', async () => host.crashes.some(({ message }) => /Чек не напечатан/.test(message)), 4000);
  },

  private: async (page, { host }) => {
    await opened(page);
    await page.evaluate(() => history.replaceState(null, '', '/?customer=Климова'));
    await page.locator('.in-request').click();
    await until('Сервер ответил 500, никто этого не обработал. Отчёта нет.', async () => host.crashes.length > 0, 4000);
    const text = decodeURIComponent(JSON.stringify(host.crashes));
    ok(!/климова/i.test(text), `В отчёт попало имя покупателя: ${text.slice(0, 220)}. Из адресов вырезают всё, что после «?».`);
    ok(/500/.test(text) && text.includes('7f3a91c2'), 'В отчёте об отказе сервера нужны статус и код обращения (X-Request-Id): по нему в журнале сервера найдут вторую половину истории.');
  },

  usual: async (page, { host }) => {
    await opened(page);
    host.online = false;
    await page.locator('.in-request').click(); await page.waitForTimeout(300);
    same(host.tried, 0, 'Пропала связь: это не сбой страницы. Попыток отправить отчёт');
    host.online = true; host.refusal = 401;
    await page.locator('.in-request').click(); await page.waitForTimeout(300);
    same(host.tried, 0, 'Закончился вход, 401: это не сбой страницы. Отчётов');
    host.refusal = 500;
    await page.locator('.in-request').click();
    await until('А вот 500 — сбой, и отчёт о нём нужен.', async () => host.crashes.length === 1, 4000);
  },

  flood: async (page, { host }) => {
    await opened(page);
    await page.locator('.again-and-again').click();
    await page.waitForTimeout(1300);
    same(host.crashes.length, 1, 'Одна и та же ошибка случилась десять раз. Отчётов');
    await page.evaluate(() => { setTimeout(() => { throw new Error('Очень длинно '.repeat(2000)); }); });
    const long = await until('Ошибка с очень длинным текстом случилась, а отчёта о ней нет: больше 64 КБ sendBeacon не отправляет. Обрежьте message до 300 знаков, stack до 4000.', async () => host.crashes.find(({ message }) => /Очень длинно/.test(message)), 3000);
    ok(long.message.length <= 300 && long.stack.length <= 4000, `Сервер берёт message до 300 знаков и stack до 4000. Здесь ${long.message.length} и ${long.stack.length}: такой отчёт он выбросит.`);
    await page.evaluate(() => { for (let index = 0; index < 40; index++) setTimeout(() => { throw new Error(`Разные сбои, номер ${index}`); }); });
    await page.waitForTimeout(500);
    ok(host.crashes.length <= 10, `Сорок разных сбоев подряд — это уже ${host.crashes.length} отчётов с одной вкладки. Хватит десяти.`);
  },

  calm: [async (page, { host }) => {
    await opened(page);
    await page.evaluate(() => { setTimeout(() => { throw undefined; }); void Promise.reject(null); });
    await page.locator('.in-handler').click();
    await page.waitForTimeout(400);
    const { calls } = await page.evaluate(() => window.beacons);
    ok(calls > 0, 'Отчёт не пробовали отправить: нужен navigator.sendBeacon. Обычный запрос оборвётся вместе с закрытой вкладкой.');
    ok(calls <= 3, `Случилось три сбоя, отправить отчёт не удалось, и попыток уже ${calls}. Сбой отчёта не должен рождать новый отчёт.`);
    await page.locator('.note').fill('Живая'); same(await page.locator('.note').inputValue(), 'Живая', 'Страница после сбоев');
    void host;
  }, { prepare: page => page.addInitScript(() => { window.beacons = { calls: 0 }; navigator.sendBeacon = () => { window.beacons.calls += 1; throw new TypeError('sendBeacon запрещён'); }; }) }],
};

export const release = {
  'w19-03-ex1': target(pageChecks(checks, { hashed: true, server: shop }), { kind: 'project', file: 'new-release.ts', editablePaths: ['new-release.ts', 'crash-reports.ts'], timeoutMs: 120000 }),
};
