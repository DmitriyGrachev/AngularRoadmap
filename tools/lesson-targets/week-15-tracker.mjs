// Week 15: stage 7 of the learner's tracker. Saved views are a whole feature in its own folder with one public entrance.
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, posix, relative, resolve } from 'node:path';
import { violations } from './axe.mjs';
import { need, ok, same, tick } from './define.mjs';
import { component, testing, visit } from './render.mjs';
import { ownSpecs, specSuite } from './suites.mjs';
import { stage3 } from './week-11.mjs';
import { stage6 } from './week-14-tracker.mjs';

const app = file => `src/app/${file}`;
const spec = { depth: 2 };
const KEY = 'issue-views', URGENT = { id: 'a', name: 'Срочные', query: { status: 'OPEN', priority: 'HIGH' } }, TITLES = { id: 'b', name: 'По названию', query: { sort: 'title' } }, MAIL = { id: 'c', name: 'Письма', query: { q: 'письмо' } };
/** The learner chooses the order of parameters, so stored views are written with the learner's own describeQuery(). */
const paramMap = given => ({ keys: Object.keys(given), has: name => name in given, get: name => given[name] ?? null, getAll: name => name in given ? [given[name]] : [] });
const written = (solution, view) => view?.query && typeof view.query === 'object' ? { ...view, query: solution.describeQuery(paramMap(view.query)) } : view;
const put = (solution, views) => localStorage.setItem(KEY, typeof views === 'string' ? views : JSON.stringify(views.map(view => written(solution, view))));

/** The tracker with views that are already in the browser. Only the address is compared, so the list of issues is answered at once. */
async function views(solution, url, stored, { clear = true } = {}) {
  need(solution, 'describeQuery'); if (clear) localStorage.clear(); if (stored) put(solution, stored);
  const view = await stage3(solution, url, { clear: false });
  if (url.startsWith('/issues')) await view.answer('/api/issues');
  return Object.assign(view, {
    links: () => view.all('.view-link').map(link => link.textContent.trim()),
    current: () => view.all('.view-link[aria-current]').map(link => link.textContent.trim()),
    names: () => view.all('.view-name').map(field => field.value),
    /** The reason may disappear together with its element. */
    problem: () => view.all('.view-problem').map(element => element.textContent.trim()).join(' '),
    /** Address of a link with its parameters in one order: the learner is free to choose another. */
    address: selector => { const { pathname, searchParams } = new URL((typeof selector === 'string' ? view.find(selector) : selector).getAttribute('href'), 'http://x'); searchParams.sort(); return `${pathname}?${decodeURIComponent(searchParams).replaceAll('+', ' ')}`; },
    async save(name) { await view.type('[name=view-name]', name); await view.click('.view-save button'); },
    async rename(index, name) { const field = view.all('.view-name')[index]; field.value = name; field.dispatchEvent(new Event('input', { bubbles: true })); field.dispatchEvent(new Event('change', { bubbles: true })); await view.stable(); return field; },
  });
}
const lost = () => document.activeElement === document.body || document.activeElement === null;
const saved = () => (JSON.parse(localStorage.getItem(KEY) ?? '[]')).map(view => view.name);

/** Files of the application with their relative imports. `later` are import() calls: they are loaded on demand. */
async function imports(folder) {
  const files = new Map();
  for (const entry of await readdir(folder, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.ts')) continue;
    const path = join(entry.parentPath, entry.name), name = relative(folder, path).replaceAll('\\', '/');
    const text = (await readFile(path, 'utf8')).replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
    const found = pattern => [...text.matchAll(pattern)].map(([, specifier]) => posix.join(posix.dirname(name), specifier)).map(target => [`${target}.ts`, `${target}/index.ts`, target].find(file => existsSync(join(folder, file))) ?? target);
    files.set(name, { now: found(/(?:from|import)\s+['"](\.[^'"]*)['"]/g), later: found(/import\(\s*['"](\.[^'"]*)['"]\s*\)/g) });
  }
  return files;
}
const applicationOf = context => dirname(context.solutionFile);

const { own, accepts, ...earlier } = Object.fromEntries(Object.entries(stage6['w14-workshop-ex1'].checks).filter(([name]) => !name.startsWith('catches-')));

export const stage7 = {
  'w15-workshop-ex1': component({
    ...earlier,
    'views-save': async solution => {
      const view = await views(solution, '/issues'); same(await view.shown('.view-save', '.view-link'), [], 'Отбора нет: сохранять нечего, формы .view-save нет.');
      await view.go('/issues?status=OPEN&page=2&priority=HIGH&junk=1'); await view.answer('/api/issues'); const before = view.http.requests.length; await view.save('  Срочные ');
      same([view.links(), saved(), view.address('.view-link')], [['Срочные'], ['Срочные'], '/issues?priority=HIGH&status=OPEN'], 'Подборка запоминает отбор без номера страницы и незнакомых параметров. Имя — без пробелов по краям.');
      same([view.current(), await view.shown('.view-save'), view.http.requests.length - before], [['Срочные'], [], 0], 'Она сразу отмечена aria-current, форма больше не нужна, запросов не прибавилось.');
      ok(!lost(), 'Форма исчезла вместе с фокусом. Отдайте его новой подборке.');
    },
    'views-open': async solution => {
      const view = await views(solution, '/issues', [URGENT, TITLES, MAIL]); same([view.links(), view.current()], [['Срочные', 'По названию', 'Письма'], []], 'Подборки идут в порядке создания.');
      await view.click(view.all('.view-link')[0]); await view.answer('/api/issues');
      same([view.parameters(), view.field('status').value, view.field('priority').value, view.current()], [{ status: 'OPEN', priority: 'HIGH' }, 'OPEN', 'HIGH', ['Срочные']], 'Ссылка открывает весь отбор целиком.');
      await view.click(view.all('.view-link')[2]); await view.answer('/api/issues'); same([view.parameters(), view.current()], [{ q: 'письмо' }, ['Письма']], 'Другая подборка заменяет отбор, а не добавляется к прежнему.');
      await view.go('/issues?page=2&priority=HIGH&status=OPEN'); await view.answer('/api/issues'); same([view.current(), await view.shown('.view-save')], [['Срочные'], []], 'Тот же отбор, записанный в другом порядке и на второй странице, — та же подборка.');
      await view.type(view.field('sort'), 'title'); await view.answer('/api/issues'); same([view.current(), await view.shown('.view-save')], [[], ['.view-save']], 'Отбор изменили: подборка больше не отмечена, новый можно сохранить.');
    },
    'views-name': async solution => {
      const view = await views(solution, '/issues?status=DONE', [URGENT]);
      for (const [name, problem] of [['   ', 'Введите название.'], ['я'.repeat(41), 'Не длиннее 40 символов.'], [' СРОЧНЫЕ ', 'Такая подборка уже есть.']]) {
        await view.save(name); same([view.problem(), view.links(), saved()], [problem, ['Срочные'], ['Срочные']], `Имя «${name.trim().slice(0, 12)}» не подходит: причина в .view-problem, список прежний.`);
      }
      await view.type('[name=view-name]', 'Готовые'); same(view.problem(), '', 'Человек исправляет имя: прежняя причина больше не нужна.');
      await view.save('я'.repeat(40)); same([view.links().length, view.current().length], [2, 1], 'Ровно 40 символов — можно.');
    },
    'views-page': async solution => {
      const view = await views(solution, '/issues', [URGENT, TITLES]); await view.click('.views-link'); same([view.url(), document.title, view.names()], ['/views', 'Подборки', ['Срочные', 'По названию']], 'Ссылка .views-link в шапке ведёт на /views.');
      same(view.all('.view-open').map(link => view.address(link)), ['/issues?priority=HIGH&status=OPEN', '/issues?sort=title'], '.view-open открывает список с этим отбором.');
      await view.rename(0, ' Утренние '); same([view.names(), saved()], [['Утренние', 'По названию'], ['Утренние', 'По названию']], 'Новое имя сохраняется по событию change, без пробелов по краям.');
      await view.rename(1, 'утренние'); same([view.names(), view.problem(), saved()], [['Утренние', 'По названию'], 'Такая подборка уже есть.', ['Утренние', 'По названию']], 'Имя занято: в поле вернулось прежнее, причина названа.');
      await view.rename(1, 'ПО НАЗВАНИЮ'); same([view.names()[1], view.problem()], ['ПО НАЗВАНИЮ', ''], 'С собственным прежним именем подборка не спорит. Причина прошлого отказа убрана.');
      await view.click('.view-open'); await view.answer('/api/issues'); same([view.links(), view.current()], [['Утренние', 'ПО НАЗВАНИЮ'], ['Утренние']], 'Страница списка видит те же подборки: store один на обе.');
    },
    'views-remove': async solution => {
      const view = await views(solution, '/views', [URGENT, TITLES, MAIL]); await view.click(view.all('.view-remove')[1]);
      same([view.names(), saved(), view.text('.view-removed').includes('По названию')], [['Срочные', 'Письма'], ['Срочные', 'Письма'], true], 'Подборка удалена сразу, в .view-removed названо её имя.');
      ok(document.activeElement === view.find('.view-undo'), 'Кнопка «Удалить» исчезла: фокус должен перейти на .view-undo.');
      await view.click('.view-undo'); same([view.names(), saved(), await view.shown('.view-removed')], [['Срочные', 'По названию', 'Письма'], ['Срочные', 'По названию', 'Письма'], []], '«Вернуть» ставит подборку на прежнее место.'); ok(!lost(), 'Кнопка «Вернуть» исчезла вместе с фокусом.');
      await view.click(view.all('.view-remove')[0]); await view.rename(0, 'Алфавит'); same(await view.shown('.view-removed'), [], 'Следующее действие с подборками убирает предложение вернуть.');
      await view.click('.view-remove'); await view.click('.view-remove'); same([view.names(), await view.shown('.empty'), view.hrefs('.empty a')], [[], ['.empty'], ['/issues']], 'Подборок не осталось: .empty со ссылкой на список.');
    },
    'views-keep': async solution => {
      const view = await views(solution, '/issues?status=DONE'); await view.save('Готовые'); const again = await views(solution, '/issues?status=DONE', null, { clear: false }); same([again.links(), again.current()], [['Готовые'], ['Готовые']], 'Приложение открыли заново: подборка на месте.');
      for (const [given, expected] of [['{не JSON', []], ['null', []], ['{"a":1}', []], [[URGENT, { id: 1 }, null, 'строка', { ...MAIL, query: 5 }, TITLES], ['Срочные', 'По названию']]]) same((await views(solution, '/views', given)).names(), expected, `В хранилище лежит ${typeof given === 'string' ? given : 'список с негодными записями'}: годные подборки остаются.`);
      const tab = await views(solution, '/views', [URGENT]); put(solution, [TITLES, URGENT]); window.dispatchEvent(new StorageEvent('storage', { key: KEY, storageArea: localStorage })); await tick(5); await tab.stable(); same(tab.names(), ['По названию', 'Срочные'], 'Подборки изменила другая вкладка.');
      const full = await views(solution, '/issues?status=DONE'), { setItem } = Storage.prototype; Storage.prototype.setItem = () => { throw new DOMException('Место кончилось.', 'QuotaExceededError'); };
      try { await full.save('Готовые'); same([full.links(), lost()], [['Готовые'], false], 'Хранилище переполнено: подборка живёт до закрытия вкладки, а страница ведёт себя как обычно, и фокус на месте.'); } finally { Storage.prototype.setItem = setItem; }
    },
    'views-portable': async solution => {
      need(solution, 'provideViews', 'ViewsBar', 'viewsRoutes', 'describeQuery'); localStorage.clear(); put(solution, [URGENT]);
      const { core } = await testing(), Books = core.Component({ selector: 'app-books', imports: [solution.ViewsBar], template: '<h1>Книги</h1><views-bar />' })(class {});
      const describe = params => new URLSearchParams(params.getAll('author').toSorted().map(author => ['author', author])).toString();
      const view = await visit([{ path: '', providers: [solution.provideViews({ path: '/books', storageKey: 'book-views', describe })], children: [{ path: 'books', component: Books }, { path: 'my', children: solution.viewsRoutes }] }], '/books?status=OPEN');
      same(view.all('.view-link, .view-save').length, 0, 'Другое приложение, другой ключ хранилища: чужих подборок здесь нет, а status=OPEN для него не отбор.');
      await view.go('/books?author=Chekhov&author=Bunin&page=4'); await view.type('[name=view-name]', 'Проза'); await view.click('.view-save button');
      same([view.find('.view-link').getAttribute('href'), JSON.parse(localStorage.getItem('book-views') ?? '[]').length, saved()], ['/books?author=Bunin&author=Chekhov', 1, ['Срочные']], 'Адрес, ключ и состав отбора берутся из настроек, а не из трекера.');
      await view.go('/my'); await view.click('.view-remove'); same(view.find('.empty a').getAttribute('href'), '/books', 'Ссылка пустой страницы — тоже.');
    },
    'views-lazy': async (solution, context) => {
      const files = await imports(applicationOf(context)), page = 'views/views-page.ts'; ok(files.has(page), 'Не найден файл views/views-page.ts: страница подборок.');
      const from = new Map([['app.config.ts', null]]); for (const name of from.keys()) for (const next of files.get(name)?.now ?? []) if (!from.has(next)) from.set(next, name);
      const chain = []; for (let name = from.has(page) ? page : null; name; name = from.get(name)) chain.unshift(name);
      same(chain, [], 'Страница подборок попала в первую загрузку приложения, вот по какой цепочке import. Разорвите её через loadComponent: () => import(…).');
      ok([...files.values()].some(({ later }) => later.includes(page)), 'views-page.ts никто не загружает: нужен import() в маршруте.');
    },
    'views-public': async (solution, context) => {
      const files = await imports(applicationOf(context)), inside = name => name.startsWith('views/'), leaks = [];
      ok(files.has('views/index.ts'), 'Не найден публичный вход views/index.ts.');
      for (const [name, { now, later }] of files) for (const target of [...now, ...later]) {
        if (!inside(name) && inside(target) && target !== 'views/index.ts') leaks.push(`${name} берёт ${target} в обход views/index.ts`);
        if (inside(name) && !inside(target) && target !== 'schema.ts') leaks.push(`${name} знает о ${target}`);
      }
      same(leaks, [], 'Границы папки views нарушены.');
    },
    lint: async (solution, context) => {
      const folder = resolve(applicationOf(context), '../..'), { ESLint } = await import('eslint'); ok(existsSync(join(folder, 'eslint.config.js')), 'Не найден eslint.config.js рядом с папкой src.');
      const eslint = new ESLint({ cwd: folder, overrideConfigFile: join(folder, 'eslint.config.js') });
      const found = (await eslint.lintFiles(['src/**/*.ts', 'src/**/*.html'])).flatMap(({ filePath, messages }) => messages.map(({ line, message, ruleId }) => `${relative(folder, filePath).replaceAll('\\', '/')}:${line} — ${message} (${ruleId})`));
      same(found.slice(0, 5), [], `Линтер нашёл ошибок: ${found.length}. Весь список: npm.cmd run practice:lint.`);
      const says = async (file, line) => (await eslint.lintText(`${line}\n`, { filePath: join(folder, app(file)) }))[0].messages.some(({ ruleId }) => /restricted-imports/.test(ruleId ?? ''));
      const rules = [['issues-list.ts', "export { ViewsStore } from './views/views.store';", true], ['app.routes.ts', "export { ViewsPage } from './views/views-page';", true], ['views/view.ts', "export type { Issue } from '../models';", true], ['views/views-bar.ts', "export { IssueService } from '../issue.service';", true], ['issues-list.ts', "export { ViewsBar } from './views';", false], ['views/view.ts', "export { text } from '../schema';", false], ['views/views-bar.ts', "export { nameProblem } from './view';", false]];
      for (const [file, line, forbidden] of rules) same(await says(file, line), forbidden, `Правило линтера, файл ${file}, строка «${line}»: ${forbidden ? 'такой import запрещён, а линтер молчит' : 'такой import разрешён, а линтер против'}.`);
    },
    'views-axe': async solution => {
      const clean = async (view, place) => same(await violations(view.element), [], `axe находит нарушения: ${place}.`);
      const list = await views(solution, '/issues?status=DONE', [URGENT, TITLES]); await list.save(''); await clean(list, 'список с подборками и отказом в имени');
      const page = await views(solution, '/views', [URGENT, TITLES]); await clean(page, 'страница подборок'); await page.click('.view-remove'); await clean(page, 'подборка удалена'); await clean(await views(solution, '/views'), 'подборок нет');
    },
    own: ownSpecs([app('views/views.spec.ts')], { minimum: 6, ...spec }),
    ...specSuite({
      application: 'w15-workshop-ex1', spec: app('views/views.spec.ts'), minimum: 6, ...spec,
      broken: {
        current: ['нынешний отбор отмечен aria-current.', app('views/views-bar.ts'), "view.query === current() ? 'true' : null", 'null'],
        name: ['имя не повторяется, даже если набрано другими буквами.', app('views/view.ts'), 'view.name.toLowerCase() === wanted', 'view.name === name'],
        broken: ['одна негодная запись не мешает остальным.', app('views/view.ts'), 'return value.map(item => viewSchema(item)).filter(result => result.ok).map(result => result.value);', 'const checked = value.map(item => viewSchema(item)); return checked.every(result => result.ok) ? checked.map(result => result.value) : [];'],
        place: ['«Вернуть» ставит подборку на прежнее место.', app('views/views.store.ts'), '[...views.slice(0, removed.index), removed.view, ...views.slice(removed.index)]', '[...views, removed.view]'],
        tab: ['изменения другой вкладки видны сразу.', app('views/views.store.ts'), ').subscribe(() => store.load());', ').subscribe();'],
        config: ['адрес берётся из настроек provideViews.', app('views/views.store.ts'), '`${path}?${view.query}`', '`/issues?${view.query}${path.slice(0, 0)}`'],
      },
    }),
  }, app('app.config.ts'), ['eslint.config.js', ...['app.html', 'app.routes.ts', 'issue-query.ts', 'issues-list.ts', 'issues-list.html'].map(app)], {
    startFrom: 'w14-workshop-ex1', creates: ['index.ts', 'provide-views.ts', 'view.ts', 'views-bar.ts', 'views-config.ts', 'views-page.ts', 'views.routes.ts', 'views.store.ts', 'views.spec.ts'].map(file => app(`views/${file}`)), library: [app('app.ts')], optional: [app('views/index.ts')], timeoutMs: 90000,
  }),
};
