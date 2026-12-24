// Week 13: two new functions of the learner's tracker. Every stage repeats the promises of the earlier ones.
import { ok, same, tick } from './define.mjs';
import { component } from './render.mjs';
import { ownSpecs, specSuite } from './suites.mjs';
import { stage3, week11 } from './week-11.mjs';

const app = file => `src/app/${file}`;
const spec = { depth: 2 };

/** Stage 4: the links with numbers. Spaces do not matter: the label and the number may be separate elements. */
const totals = view => view.texts('.totals a').map(text => text.replace(/\s+/g, ''));
const addresses = view => view.all('.totals a').map(link => Object.fromEntries(new URL(link.getAttribute('href'), 'http://x').searchParams));
const current = view => view.all('.totals a').filter(link => link.getAttribute('aria-current') === 'true').map(link => link.textContent.trim().split(/\s/)[0]);
const UNKNOWN = ['Все—', 'Открыта—', 'Вработе—', 'Закрыта—'];
const TOTALS = app('status-totals.ts');

/** Stage 5: saved issues. `clear: false` opens the application again with the same browser storage. */
const KEY = 'saved-issues';
export const stored = () => JSON.parse(localStorage.getItem(KEY) ?? 'null');
export async function savedPage(solution, ids) { localStorage.clear(); if (ids) localStorage.setItem(KEY, typeof ids === 'string' ? ids : JSON.stringify(ids)); const view = await stage3(solution, '/saved', { clear: false }); await tick(5); await view.stable(); return view; }
export const loads = view => view.http.requests.filter(entry => /^\/api\/issues\/ISS-/.test(entry.path)).map(entry => entry.path.slice(-7));
export const star = (view, id) => view.all('.star').find(button => button.getAttribute('aria-label')?.includes(id)) ?? (() => { throw new Error(`Нет кнопки .star, в aria-label которой есть номер ${id}.`); })();
const pressed = (view, id) => star(view, id).getAttribute('aria-pressed');
export const count = view => Number(/\d+/.exec(view.text('.saved-link'))?.[0] ?? NaN);
export const items = view => view.texts('.saved-item').map(text => /ISS-\d+/.exec(text)?.[0]);

export const features = {
  'w13-05-ex1': component({
    ...week11['w11-workshop-ex1'].checks,
    totals: async solution => {
      const view = await stage3(solution, '/issues?q=отчёт&priority=HIGH');
      same(totals(view), UNKNOWN, 'Над списком четыре ссылки .totals a. Сервер ещё не ответил: числа неизвестны, а не равны нулю.');
      await view.answer('/api/summary');
      same(totals(view), ['Все32', 'Открыта15', 'Вработе7', 'Закрыта10'], 'Цифры — обо всех заявках: поиск и приоритет их не меняют.');
      same(view.summaries(), 1, 'Шапка и цифры берут один ответ. Сейчас запросов /api/summary');
      ok(view.text('.open-count').includes('15'), 'Счётчик в шапке работает по-прежнему.');
    },
    'totals-address': async solution => {
      const view = await stage3(solution, '/issues?status=DONE&q=отчёт&sort=title&page=2'), rest = { q: 'отчёт', sort: 'title' };
      same(addresses(view), [rest, { ...rest, status: 'OPEN' }, { ...rest, status: 'IN_PROGRESS' }, { ...rest, status: 'DONE' }], 'Ссылка меняет в адресе только статус и возвращает на первую страницу.');
      same(current(view), ['Закрыта'], 'aria-current="true" стоит у выбранной ссылки и только у неё.');
      await view.click(view.all('.totals a')[1]);
      same([current(view), view.field('status').value, view.asked().at(-1)], [['Открыта'], 'OPEN', { page: '0', size: '10', status: 'OPEN', q: 'отчёт', sort: 'title' }], 'Нажали «Открыта»: отметка, поле «Статус» и запрос говорят об одном.');
      await view.back(); same([current(view), view.field('status').value], [['Закрыта'], 'DONE'], '«Назад» возвращает прежний статус и в цифрах, и в поле.');
      const all = await stage3(solution, '/issues'); same(current(all), ['Все'], 'Статус не выбран: отмечено «Все».');
    },
    'totals-refresh': async solution => {
      const path = '/api/issues/ISS-003', view = await stage3(solution, '/issues'); await view.answer('/api/summary'); await view.answer('/api/issues');
      await view.go('/issues/ISS-003'); await view.answer(path); await view.press('В работе'); await view.answer(path); await view.go('/issues');
      same(totals(view)[1], 'Открыта15', 'Пока новых чисел нет, видны прежние: ничего не мигает.');
      await view.answer('/api/summary'); same(totals(view), ['Все32', 'Открыта14', 'Вработе8', 'Закрыта10'], 'Статус одной заявки изменён, цифры обновились.');
      same(view.summaries(), 2, 'Спрашивать сводку нужно при открытии приложения и после записи. Сейчас запросов /api/summary');
    },
    'totals-unknown': async solution => {
      const view = await stage3(solution, '/issues?status=OPEN'); await view.answer('/api/issues'); await view.fail('/api/summary', 503, 'Сервер перегружен.');
      same([totals(view), view.all('.issue-row').length], [UNKNOWN, 10], 'Сводка не пришла: вместо чисел «—», список работает.');
      await view.click(view.all('.totals a')[3]); same(view.asked().at(-1).status, 'DONE', 'И ссылки работают.');
    },
    own: ownSpecs([app('totals.spec.ts')], { minimum: 3, ...spec }),
    ...specSuite({
      application: 'w13-05-ex1', spec: app('totals.spec.ts'), minimum: 3, ...spec,
      broken: {
        zero: ['пока сервер не ответил, вместо числа «—», а не 0.', TOTALS, "item.count ?? '—'", 'item.count ?? 0'],
        page: ['ссылка возвращает на первую страницу.', TOTALS, ', page: null }', ' }'],
        search: ['поиск и порядок остаются в адресе.', TOTALS, ' queryParamsHandling="merge"', ''],
        current: ['aria-current стоит только у выбранной ссылки.', TOTALS, "item.status === current() ? 'true' : null", "'true'"],
        twice: ['сводку спрашивают один раз.', TOTALS, 'inject(IssueService).summary;', "toSignal(inject(HttpClient).get<Record<IssueStatus, number>>('/api/summary').pipe(catchError(() => of(null))), { initialValue: null });",
          TOTALS, "import { RouterLink } from '@angular/router';", "import { RouterLink } from '@angular/router';\nimport { HttpClient } from '@angular/common/http';\nimport { toSignal } from '@angular/core/rxjs-interop';\nimport { catchError, of } from 'rxjs';"],
      },
    }),
  }, app('app.config.ts'), ['issue.service.ts', 'issues-list.ts', 'issues-list.html'].map(app), {
    library: [app('app.ts')], startFrom: 'w11-workshop-ex1', creates: ['status-totals.ts', 'totals.spec.ts'].map(app), timeoutMs: 60000,
  }),

};

const { own, accepts, ...earlier } = Object.fromEntries(Object.entries(features['w13-05-ex1'].checks).filter(([name]) => !name.startsWith('catches-')));
const ISSUE = app('saved-issue.ts'), STORE = app('saved.ts');
features['w13-workshop-ex1'] = component({
  ...earlier,
  star: async solution => {
    const view = await stage3(solution, '/issues'); await view.answer('/api/issues'); const before = view.http.requests.length;
    same([view.all('.issue-row').length, view.all('.star').length, view.all('a .star, button .star').length], [10, 10, 0], 'Звёздочка есть у каждой строки и стоит рядом со ссылкой, а не внутри неё.');
    const label = star(view, 'ISS-032').getAttribute('aria-label'); same([pressed(view, 'ISS-032'), count(view)], ['false', 0], 'Сначала избранного нет.');
    await view.click(star(view, 'ISS-032')); await view.click(star(view, 'ISS-030'));
    same([pressed(view, 'ISS-032'), pressed(view, 'ISS-031'), count(view), view.url()], ['true', 'false', 2, '/issues'], 'Нажали две звёздочки: отмечены только они, число в шапке выросло, страница прежняя.');
    same(star(view, 'ISS-032').getAttribute('aria-label'), label, 'Название кнопки не меняется: состояние сообщает aria-pressed.');
    await view.click(star(view, 'ISS-032')); same([pressed(view, 'ISS-032'), count(view), view.http.requests.length - before], ['false', 1, 0], 'Второе нажатие убирает заявку. Серверу об избранном знать незачем.');
    await view.go('/issues/ISS-030'); await view.answer('/api/issues/ISS-030'); same(pressed(view, 'ISS-030'), 'true', 'На странице заявки та же звёздочка и то же состояние.');
    await view.click(star(view, 'ISS-030')); await view.go('/issues'); await view.answer('/api/issues'); same([pressed(view, 'ISS-030'), count(view)], ['false', 0], 'Убрали на странице заявки: в списке и в шапке тоже.');
  },
  'saved-storage': async solution => {
    const view = await stage3(solution, '/issues'); await view.answer('/api/issues'); for (const id of ['ISS-032', 'ISS-029']) await view.click(star(view, id));
    same(stored(), ['ISS-029', 'ISS-032'], `В localStorage под ключом ${KEY} — номера, последняя добавленная первой.`);
    const again = await stage3(solution, '/issues', { clear: false }); await again.answer('/api/issues'); same([count(again), pressed(again, 'ISS-029')], [2, 'true'], 'Приложение открыли заново: избранное на месте.');
    for (const [given, expected] of [['{не JSON', 0], ['null', 0], ['{"a":1}', 0], ['"ISS-001"', 0], ['["ISS-001",5,null,"ISS-001"]', 1]]) { localStorage.setItem(KEY, given); same(count(await stage3(solution, '/issues', { clear: false })), expected, `В хранилище лежит ${given}. Берём только номера, каждый один раз. Избранных заявок`); }
    localStorage.clear(); const full = await stage3(solution, '/issues'), { setItem } = Storage.prototype; await full.answer('/api/issues');
    Storage.prototype.setItem = () => { throw new DOMException('Место кончилось.', 'QuotaExceededError'); };
    try { await full.click(star(full, 'ISS-032')); await full.stable(); same([pressed(full, 'ISS-032'), count(full)], ['true', 1], 'Хранилище переполнено или запрещено: звёздочка всё равно работает, пока вкладка открыта.'); } finally { Storage.prototype.setItem = setItem; }
  },
  'saved-page': async solution => {
    const view = await savedPage(solution, ['ISS-003', 'ISS-030', 'ISS-001']);
    same([document.title, loads(view)], ['Избранное', ['ISS-003', 'ISS-030', 'ISS-001']], '/saved запрашивает все избранные заявки сразу, каждую один раз.');
    same([items(view), view.all('.saved-item .loading').length], [['ISS-003', 'ISS-030', 'ISS-001'], 3], 'Пока ответов нет, видно три строки .saved-item с .loading.');
    await view.answer('/api/issues/ISS-030'); same([items(view), view.all('.saved-item .loading').length, view.hrefs('.saved-item .issue-row')], [['ISS-003', 'ISS-030', 'ISS-001'], 2, ['/issues/ISS-030']], 'Пришёл один ответ: он уже на экране, порядок строк прежний.');
    await view.click('.saved-item .issue-row'); same(view.url(), '/issues/ISS-030', 'Строка ведёт на страницу заявки.');
    const none = await savedPage(solution); same([loads(none), await none.shown('.empty', '.saved-item'), none.hrefs('.empty a')], [[], ['.empty'], ['/issues']], 'Избранного нет: .empty со ссылкой на список, запросов нет.');
  },
  'saved-partial': async solution => {
    const view = await savedPage(solution, ['ISS-003', 'ISS-404', 'ISS-001']); await view.answer('/api/issues/ISS-003'); await view.answer('/api/issues/ISS-404'); await view.fail('/api/issues/ISS-001', 503, 'Сервер перегружен.');
    const [first, second, third] = view.all('.saved-item'), inside = item => ['.issue-row', '.failed', '.gone', '.retry', '.loading'].filter(selector => item.querySelector(selector));
    same([inside(first), inside(second), inside(third)], [['.issue-row'], ['.gone'], ['.failed', '.retry']], 'Три итога рядом: заявка, удалённая заявка (повторять бесполезно) и отказ сервера.');
    ok(second.textContent.includes('ISS-404') && third.textContent.includes('ISS-001') && third.textContent.includes('Сервер перегружен.'), 'В .gone и .failed есть номер заявки, в .failed — причина.');
    await view.click(third.querySelector('.retry')); same([loads(view).slice(3), inside(view.all('.saved-item')[0])], [['ISS-001'], ['.issue-row']], '«Повторить» запрашивает только свою заявку, остальные на месте.');
    await view.answer('/api/issues/ISS-001'); same(inside(view.all('.saved-item')[2]), ['.issue-row'], 'Удачный повтор показывает заявку.');
    await view.click(star(view, 'ISS-404')); same(stored(), ['ISS-003', 'ISS-001'], 'Удалённую заявку можно убрать из избранного её звёздочкой.');
  },
  'saved-remove': async solution => {
    const view = await savedPage(solution, ['ISS-003', 'ISS-030', 'ISS-001']); for (const id of ['ISS-003', 'ISS-030', 'ISS-001']) await view.answer(`/api/issues/${id}`);
    const button = star(view, 'ISS-030'); button.focus(); await view.click(button); await tick(5); await view.stable();
    same([items(view), count(view), loads(view).length], [['ISS-003', 'ISS-001'], 2, 3], 'Убрали одну заявку: исчезла её строка, остальные не загружаются заново.');
    ok(document.activeElement !== document.body, 'Нажатая звёздочка исчезла, и фокус пропал вместе с ней. Верните его в заголовок или на соседнюю звёздочку.');
    for (const id of ['ISS-003', 'ISS-001']) await view.click(star(view, id)); same(await view.shown('.empty', '.saved-item'), ['.empty'], 'Убрали последнюю: .empty.');
  },
  tabs: async solution => {
    const view = await savedPage(solution, ['ISS-003']); await view.answer('/api/issues/ISS-003');
    const elsewhere = async (key, value) => { if (value === null) localStorage.clear(); else localStorage.setItem(key, value); window.dispatchEvent(new StorageEvent('storage', { key, newValue: value, storageArea: localStorage })); await tick(5); await view.stable(); };
    await elsewhere(KEY, '["ISS-030","ISS-003"]'); same([count(view), items(view), loads(view)], [2, ['ISS-030', 'ISS-003'], ['ISS-003', 'ISS-030']], 'В другой вкладке добавили заявку: здесь она появилась без перезагрузки, прежняя не запрошена снова.');
    await elsewhere(KEY, '{не JSON'); same(count(view), 0, 'Другая вкладка записала непонятное: избранное пусто, ошибки нет.');
    await elsewhere(KEY, '["ISS-001"]'); await elsewhere(null, null); same(count(view), 0, 'Хранилище очистили целиком: событие приходит без key.');
  },
  own: ownSpecs([app('saved.spec.ts')], { minimum: 4, ...spec }),
  ...specSuite({
    application: 'w13-workshop-ex1', spec: app('saved.spec.ts'), minimum: 4, ...spec,
    broken: {
      keep: ['избранное переживает перезагрузку.', STORE, 'localStorage.setItem(KEY, JSON.stringify(this.list()));', ''],
      garbage: ['непонятное содержимое хранилища — это пустое избранное, а не поломка.', STORE, "Array.isArray(value) ? [...new Set(value.filter(id => typeof id === 'string'))] : [];\n  } catch {\n    return [];", 'value as string[];\n  } catch (error) {\n    throw error;'],
      order: ['последняя добавленная заявка — первая.', STORE, '[id, ...ids]', '[...ids, id]'],
      retry: ['«Повторить» запрашивает заявку ещё раз.', ISSUE, 'attempt.set(attempt() + 1)', 'attempt.set(attempt())'],
      gone: ['ответ 404 — это .gone без кнопки «Повторить».', ISSUE, '<p class="notice gone">Заявки {{ id() }} больше нет.</p>', '<p class="notice failed">{{ id() }} не загрузилась. <button type="button" class="retry">Повторить</button></p>'],
    },
  }),
}, app('app.config.ts'), ['app.routes.ts', 'app.ts', 'app.html', 'issues-list.ts', 'issues-list.html', 'issue-detail.ts', 'issue-detail.html'].map(app), {
  library: [app('issue.service.ts')], startFrom: 'w13-05-ex1', creates: ['saved.ts', 'star.ts', 'issue-row.ts', 'saved-issue.ts', 'saved-page.ts', 'saved.spec.ts'].map(app), timeoutMs: 60000,
});
