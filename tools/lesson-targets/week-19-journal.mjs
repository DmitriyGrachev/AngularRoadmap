// The slow journal. Everything is checked on a real page: positions, scripts on demand and the amount of work.
import { join } from 'node:path';
import { pageChecks, until } from '../browser/page.mjs';
import { ok, same, sameText, target } from './define.mjs';

const ready = join(import.meta.dirname, '../../practice/ui/w19-02-ex1/journal.ts');
const entries = async () => (await import(ready)).journal;
const WHEN = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Europe/Moscow' });
const textOf = ({ at, who, action, object }) => [WHEN.format(new Date(at)), who, action, object].join(' | ');
const found = async wanted => (await entries()).filter(({ who, action, object }) => `${who} ${action} ${object}`.toLowerCase().includes(wanted));

const opened = page => until('Журнал не открылся: нет ни одной строки .row с ячейкой .when.', async () => await page.locator('.rows .row .when').count() > 0, 20_000);
/** What a person sees now: the rows inside the area, from top to bottom. */
const seen = page => page.locator('.rows').evaluate(area => {
  const box = area.getBoundingClientRect(), rows = [...area.querySelectorAll('.row')].map(row => ({ row, place: row.getBoundingClientRect() })).sort((a, b) => a.place.top - b.place.top);
  const visible = rows.filter(({ place }) => place.bottom > box.top + 1 && place.top < box.bottom - 1);
  return {
    total: rows.length, top: box.top, bottom: box.top + area.clientHeight,
    rows: visible.map(({ row, place }) => ({ text: ['.when', '.who', '.action', '.object'].map(name => row.querySelector(name)?.textContent.trim()).join(' | '), top: place.top, bottom: place.bottom, index: row.getAttribute('aria-rowindex') })),
  };
});
const countOf = page => page.locator('.found').innerText();
async function type(page, text) { await page.locator('.query').fill(text); }

/** The area is filled with rows that follow one another. */
function whole({ rows, top, bottom }, where) {
  ok(rows.length > 0, `${where}: область списка пустая.`);
  ok(rows[0].top <= top + 1 && rows.at(-1).bottom >= bottom - 2, `${where}: строки занимают не всю область, видна пустота. Совпадает ли itemSize с настоящей высотой строки?`);
  rows.slice(1).forEach((row, index) => ok(Math.abs(row.top - rows[index].bottom) < 1, `${where}: между строками ${Math.round(row.top - rows[index].bottom)} px, а должны стоять вплотную.`));
}

const busiest = (done, limit) => done.filter(({ times }) => times > limit).slice(0, 3).map(({ name, times }) => `${name} — ${times} ${times % 10 > 1 && times % 10 < 5 && Math.floor(times % 100 / 10) !== 1 ? 'раза' : 'раз'}`).join(', ');

const checks = {
  search: async page => {
    await opened(page);
    const all = await entries(), mine = await found('климова');
    sameText(await countOf(page), `Записей: ${all.length}`, 'Число записей сразу после открытия');
    same((await seen(page)).rows.slice(0, 3).map(({ text }) => text), all.slice(0, 3).map(textOf), 'Первые строки: время, кто, что и где');
    await page.locator('.rows').evaluate(area => { area.scrollTop = 9000; });
    await type(page, 'Климова');
    await until(async () => `Искали «Климова», а в .found «${await countOf(page)}». Нужно «Записей: ${mine.length}».`, async () => await countOf(page) === `Записей: ${mine.length}`);
    await until(async () => `Список пролистали, потом стали искать. Результат показывают с первой строки, а сверху стоит «${(await seen(page)).rows[0]?.text ?? 'пустота'}».`, async () => (await seen(page)).rows[0]?.text === textOf(mine[0]));
    whole(await seen(page), 'После поиска');
    await type(page, 'нет такого');
    await until('Ничего не нашлось — в .found должно быть «Ничего не найдено», а строк нет.', async () => await countOf(page) === 'Ничего не найдено' && await page.locator('.row').count() === 0);
    await type(page, '');
    await until('Поиск очистили, а прежний список не вернулся.', async () => await countOf(page) === `Записей: ${all.length}` && (await seen(page)).rows[0]?.text === textOf(all[0]));
  },

  window: async page => {
    await opened(page);
    const { total, rows } = await seen(page);
    ok(total <= 100, `На странице ${total} строк, а видно ${rows.length}. Браузер построил, раскрасил и держит в памяти все.`);
    for (const place of [12_000, 55_000]) {
      await page.locator('.rows').evaluate((area, top) => { area.scrollTop = top; }, place);
      await until(async () => `Прокрутили на ${place} px, а строк там нет.`, async () => { const now = await seen(page); return now.rows.length >= 12 && now.rows[0].top <= now.top + 1; }, 3000);
      const now = await seen(page);
      whole(now, `Прокрутили на ${place} px`);
      ok(now.total <= 100, `После прокрутки на странице ${now.total} строк. Те, что ушли с экрана, должны уходить и со страницы.`);
    }
  },

  end: async page => {
    await opened(page);
    const all = await entries(), area = page.locator('.rows');
    await page.locator('.query').focus();
    await page.keyboard.press('Tab');
    ok(await area.evaluate(element => element === document.activeElement), 'Из поля поиска клавиша Tab ведёт в список (.rows). Без фокуса его не прокрутить с клавиатуры.');
    await page.keyboard.press('End');
    await until(async () => `Нажали End, а последняя запись не показана. Нижняя строка на экране: «${(await seen(page)).rows.at(-1)?.text ?? 'пусто'}».`, async () => {
      const now = await seen(page), last = now.rows.at(-1);
      return last?.text === textOf(all.at(-1)) && last.bottom <= now.bottom + 1;
    });
    whole(await seen(page), 'В самом конце');
    await page.keyboard.press('Home');
    await until('Нажали Home, а первая запись не показана.', async () => { const now = await seen(page); return now.rows[0]?.text === textOf(all[0]) && now.rows[0].top >= now.top - 1; });
  },

  idle: [async (page, { work }) => {
    await opened(page);
    const ticked = await work(async () => {
      await page.clock.fastForward(5000);
      await until('Прошло пять секунд, а в .clock по-прежнему «Открыт 0 с».', async () => await page.locator('.clock').innerText() === 'Открыт 5 с');
    });
    ok(!busiest(ticked, 1000), `Прошло пять секунд, изменилось одно число в шапке. А ваш код за это время: ${busiest(ticked, 1000)}. Список не изменился, пересчитывать его незачем.`);
    const scrolled = await work(async () => { await page.locator('.rows').evaluate(area => { area.scrollTop = 4000; }); await page.waitForTimeout(400); });
    ok(!busiest(scrolled, 1000), `Список прокрутили на сотню строк. Ваш код за это время: ${busiest(scrolled, 1000)}. Записи те же, отбирать их заново незачем.`);
  }, { prepare: page => page.clock.install() }],

  hover: async (page, { work }) => {
    await opened(page);
    const box = await page.locator('.rows').boundingBox(), over = async line => { await page.mouse.move(box.x + 300, box.y + 18 + 37 * line); await page.waitForTimeout(60); };
    const colours = () => page.locator('.rows').evaluate(area => [...area.querySelectorAll('.row')].slice(0, 8).map(row => getComputedStyle(row).backgroundColor));
    await over(2);
    await until('Строка под мышью должна выделяться фоном, соседние — нет.', async () => { const now = await colours(); return now[2] !== now[3] && now[3] === now[4]; }, 5000);
    // The clock on the page ticks once in five seconds and may fall into one attempt, not into two in a row.
    let done;
    for (let attempt = 0; attempt < 2; attempt++) { done = await work(async () => { for (let line = 3; line < 8; line++) await over(line); }); if (!done.length) break; }
    ok(!done.length, `Мышь прошла по пяти строкам, и ваш код сработал: ${busiest(done, 0)}. Подсветку умеет CSS, тогда не сработает ничего.`);
  },

  formatter: [async page => {
    await opened(page);
    await type(page, 'вход'); await until('Поиск «вход» ничего не нашёл.', async () => await countOf(page) !== `Записей: ${(await entries()).length}`);
    const { made } = await page.evaluate(() => window.formatters);
    ok(made <= 5, `Чтобы открыть журнал и найти «вход», форматтер дат создали ${made} раз. Создание дорогое, работа дешёвая: хватит одного на все строки.`);
  }, { prepare: page => page.addInitScript(() => {
    window.formatters = { made: 0 };
    const Original = Intl.DateTimeFormat;
    Intl.DateTimeFormat = new Proxy(Original, { construct(target, given) { window.formatters.made += 1; return Reflect.construct(target, given); }, apply(target, self, given) { window.formatters.made += 1; return Reflect.apply(target, self, given); } });
    // These create a formatter inside.
    for (const name of ['toLocaleString', 'toLocaleDateString', 'toLocaleTimeString']) { const original = Date.prototype[name]; Date.prototype[name] = function (...given) { window.formatters.made += 1; return original.apply(this, given); }; }
  }) }],

  report: async (page, { scripts }) => {
    await opened(page);
    const before = [...scripts], toggle = page.locator('.report-toggle');
    same(await page.locator('.report').count(), 0, 'Сводку никто не открывал');
    await toggle.click();
    await until('Нажали «Сводка за месяц», а таблицы .report нет.', async () => await page.locator('.report').count() === 1);
    const late = scripts.filter(name => !before.includes(name));
    ok(late.length > 0, `Сводку открыли, и ни одного нового файла не понадобилось: её код вместе с таблицей Material загрузился сразу, со всей страницей. Он нужен только тем, кто нажмёт кнопку.`);
    ok((await page.locator('.report').innerText()).includes('Анна Климова'), 'В сводке нет строк с людьми.');
    same(await toggle.getAttribute('aria-expanded'), 'true', 'aria-expanded, когда сводка открыта');
    await toggle.click();
    await until('Нажали ещё раз, а сводка осталась.', async () => await page.locator('.report').count() === 0);
  },

  offline: [async page => {
    await opened(page);
    await page.route(/\.js$/, route => route.abort());
    await page.locator('.report-toggle').click();
    await until('Файл сводки не загрузился. На месте сводки нужна строка .report-failed с role="alert": человек не должен гадать, нажалась ли кнопка.', async () => await page.locator('.report-failed[role=alert]').count() === 1 && (await page.locator('.report-failed').innerText()).trim().length > 5, 5000);
  }],

  closed: [async (page, { work }) => {
    await opened(page);
    await page.locator('.toggle-page').click();
    await until('Журнал не закрылся.', async () => await page.locator('.table').count() === 0);
    const done = await work(async () => { await page.clock.fastForward(5000); await page.waitForTimeout(100); await page.clock.fastForward(5000); await page.waitForTimeout(100); });
    ok(!done.length, `Журнал закрыт, прошло десять секунд, а его код всё ещё работает: ${busiest(done, 0)}. Откроют журнал десять раз — будет десять таких хвостов.`);
  }, { prepare: page => page.clock.install() }],

  reader: async page => {
    await opened(page);
    const all = await entries(), table = page.locator('.table');
    same(await table.getAttribute('aria-rowcount'), String(all.length + 1), 'На странице лишь часть строк. Сколько их всего, вместе с шапкой, говорит aria-rowcount у .table');
    await page.locator('.rows').evaluate(area => { area.scrollTop = 20_000; });
    const first = await until('Список прокрутили, а строк не видно.', async () => { const [row] = (await seen(page)).rows; return row && row.text !== textOf(all[0]) && row; });
    same(first.index, String(all.findIndex(entry => textOf(entry) === first.text) + 2), `Номер строки «${first.text}» в aria-rowindex. Шапка — первая, первая запись — вторая`);
    await page.addScriptTag({ path: join(import.meta.dirname, '../../node_modules/axe-core/axe.min.js') });
    const problems = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] })).violations.map(({ id, help, nodes }) => `${id} (${help}): ${nodes[0].target}`));
    ok(!problems.length, `axe нашёл нарушения:\n    ${problems.join('\n    ')}`);
  },
};

export const journal = {
  'w19-02-ex1': target(pageChecks(checks), { kind: 'project', file: 'journal-page.ts', editablePaths: ['journal-page.ts', 'journal-page.html', 'journal-page.css'], timeoutMs: 120000 }),
};
