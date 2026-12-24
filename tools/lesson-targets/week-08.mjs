import { need, ok, same, unchanged } from './define.mjs';
import { component, host, members, openApp, sourceOf, testing, visit } from './render.mjs';

/** A fresh application: services provided in root are created anew. */
async function service(token, ...providers) {
  const { TestBed } = await testing();
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers });
  return TestBed.inject(token);
}
const readonly = (object, ...names) => {
  members(object, ...names);
  const open = names.filter(name => typeof object[name]?.set === 'function');
  ok(!open.length, `Снаружи можно записать в ${open.join(', ')}. Отдавайте .asReadonly(), а изменять разрешите только методам.`);
};

const links = (view, selector) => view.all(selector).map(link => link.getAttribute('href'));
/** Routes of w8-04 for a person who has (or has not) signed in. */
const enter = (solution, url, role, leave = () => true) => visit(solution.routes, url, {
  inherit: 'always', providers: [{ provide: solution.Questions, useValue: { leave } }],
  prepare: view => { if (role) view.inject(solution.Session).signIn({ name: 'Оля', role }); },
});
/** The workspace of w8-05 with a second page to leave for and come back from. */
async function workspace(solution, url, saved) {
  const { core } = await testing(), Other = core.Component({ selector: 'other-page', template: 'другая страница' })(class {});
  localStorage.clear(); if (saved !== undefined) localStorage.setItem(solution.COMPACT_KEY, saved);
  const view = await visit([{ path: 'issues', component: solution.WorkspacePage }, { path: 'about', component: Other }], url);
  return Object.assign(view, {
    titles: () => view.texts('li'), chosen: () => view.texts('h2')[0], draft: () => view.all('textarea')[0]?.value,
    choose: title => view.click(view.all('li button').find(button => button.textContent.trim() === title) ?? 'li button'),
  });
}
/** The tracker of the local stage, opened at an address. */
async function tracker(solution, url) {
  const view = await openApp(solution.App, solution.appConfig, url);
  return Object.assign(view, {
    ids: () => view.all('.issue-row').map(row => /ISS-\d+/.exec(row.textContent)?.[0]),
    field: name => view.find(`[name="${name}"]`),
    parameters: () => Object.fromEntries(new URL(view.url(), 'http://x').searchParams),
  });
}
const NEWEST = ['012', '011', '010', '009', '008', '007', '006', '005', '004', '003', '002', '001'].map(number => `ISS-${number}`);
const some = (...numbers) => numbers.map(number => `ISS-${String(number).padStart(3, '0')}`);
const thrownOrValue = action => { try { return action(); } catch (error) { return error.message.split('\n')[0]; } };

export const week08 = {
  'w8-01-ex1': component({
    store: async solution => {
      need(solution, 'IssueStore', 'IssueList', 'IssueDetails', 'OpenCounter');
      const store = members(await service(solution.IssueStore), 'issues', 'selectedId', 'selected', 'openCount', 'select', 'changeStatus'), before = store.issues();
      same([before.length, store.selectedId(), store.selected(), store.openCount()], [4, null, undefined, 2], 'Сначала заявки взяты из ISSUES, ничего не выбрано, открытых две.');
      store.select('ISS-001');
      same([store.selectedId(), store.selected()?.title], ['ISS-001', 'Не приходит письмо'], 'После select(id) поле selected находит заявку.');
      store.changeStatus('ISS-001', 'DONE');
      same([store.selected()?.status, store.openCount()], ['DONE', 1], 'selected и openCount — computed: они следуют за списком.');
      same([before[0].status, store.issues()[1] === before[1]], ['OPEN', true], 'changeStatus создаёт копию одной заявки, остальные остаются прежними.');
      store.changeStatus('ISS-999', 'DONE');
      same([store.issues().length, store.openCount()], [4, 1], 'Неизвестный id ничего не меняет.');
    },
    'read-only': async solution => readonly(await service(solution.IssueStore), 'issues', 'selectedId'),
    shared: async solution => {
      const view = await host('<open-counter /><issue-list /><issue-details />', { imports: [solution.IssueList, solution.IssueDetails, solution.OpenCounter] });
      same([view.texts('.empty'), view.text('.open')], [['Выберите заявку'], 'Открыто: 2'], 'Пока ничего не выбрано, детали просят выбрать.');
      await view.click(view.all('issue-list button')[2]);
      same([view.text('issue-details h2'), view.all('issue-list button').map(button => button.getAttribute('aria-pressed'))], ['Фильтр забывает выбор', ['false', 'false', 'true', 'false']], 'Выбор в списке виден в деталях: оба берут его из одного сервиса.');
      await view.click(view.all('issue-details button').find(button => button.textContent.trim() === 'Закрыта'));
      same([view.text('.status'), view.all('issue-list button')[2].textContent.trim(), view.text('.open')], ['Закрыта', 'Фильтр забывает выбор · Закрыта', 'Открыто: 1'], 'Статус изменили в деталях, и об этом знают список и счётчик.');
    },
    'one-instance': async solution => {
      const { core } = await testing(), second = core.signal(false);
      const view = await host('<issue-list class="a" />@if (second()) { <issue-list class="b" /> }', { imports: [solution.IssueList], fields: { second } });
      const pressed = list => view.all(`${list} button`).findIndex(button => button.getAttribute('aria-pressed') === 'true');
      await view.click(view.all('.a button')[1]); second.set(true); await view.stable();
      same([pressed('.a'), pressed('.b')], [1, 1], 'Второй список создан позже, но видит тот же выбор. Если выбор разный, экземпляров сервиса несколько: проверьте new и providers компонентов.');
      await view.click(view.all('.b button')[3]); second.set(false); await view.stable();
      same(pressed('.a'), 3, 'Второй список убрали, а выбор остался: он принадлежит сервису, а не компоненту.');
    },
    owners: async (solution, context) => {
      for (const file of ['issue-list.ts', 'issue-details.ts', 'open-counter.ts']) ok(!/\bISSUES\b/.test(await sourceOf(context, file)), `${file} всё ещё импортирует ISSUES. Данные приходят только из IssueStore.`);
    },
  }, 'issue-store.ts', ['issue-store.ts', 'issue-list.ts', 'issue-details.ts', 'open-counter.ts']),

  'w8-02-ex1': component({
    defaults: async solution => {
      need(solution, 'NOW', 'AUDIT_OPTIONS', 'AUDIT_SINK', 'provideAudit', 'AuditLog', 'AuditPanel');
      const log = await service(solution.AuditLog), from = Date.now();
      for (let number = 1; number <= 6; number++) log.add(`запись ${number}`);
      same([log.entries().map(entry => entry.text), log.entries()[0].at >= from], [['запись 6', 'запись 5', 'запись 4', 'запись 3', 'запись 2'], true], 'Без настройки журнал хранит пять последних записей, а время берёт у Date.now: значение по умолчанию — factory у InjectionToken.');
      const { TestBed } = await testing();
      const options = thrownOrValue(() => TestBed.inject(solution.AUDIT_OPTIONS)), now = thrownOrValue(() => TestBed.inject(solution.NOW));
      same([options, typeof now], [{ limit: 5 }, 'function'], 'AUDIT_OPTIONS и NOW доступны без настройки: new InjectionToken(имя, { factory: () => … }).');
    },
    options: async solution => {
      const log = await service(solution.AuditLog, solution.provideAudit({ limit: 2 }));
      for (const text of ['а', 'б', 'в']) log.add(text);
      same(log.entries().map(entry => entry.text), ['в', 'б'], 'provideAudit({ limit: 2 }) меняет предел: { provide: AUDIT_OPTIONS, useValue: options }.');
    },
    time: async solution => {
      let now = 1000;
      const log = await service(solution.AuditLog, { provide: solution.NOW, useValue: () => now });
      log.add('первая'); now = 2000; log.add('вторая');
      same(log.entries().map(entry => entry.at), [2000, 1000], 'Время журнал спрашивает у NOW, причём при каждой записи. Тогда в тесте его можно подменить.');
    },
    sinks: async solution => {
      const first = [], second = [];
      const log = await service(solution.AuditLog, solution.provideAudit({ limit: 5 }, entry => first.push(entry.text), entry => second.push(entry.text)));
      log.add('заявка закрыта');
      same([first, second], [['заявка закрыта'], ['заявка закрыта']], 'Запись получают все: каждый получатель предоставлен с multi: true.');
    },
    scope: async solution => {
      const { TestBed } = await testing();
      const view = await host('<audit-panel class="a" name="Склад" /><audit-panel class="b" name="Касса" />', { imports: [solution.AuditPanel], providers: [solution.provideAudit({ limit: 2 })] });
      for (let press = 0; press < 3; press++) await view.click('.a button');
      same([view.texts('.a li'), view.texts('.b li')], [['Склад: отметка', 'Склад: отметка'], []], 'У каждой панели свой журнал, а предел общий: providers: [AuditLog] у компонента, настройки — у приложения.');
      same(TestBed.inject(solution.AuditLog).entries(), [], 'Общий журнал приложения записей панели не видит.');
    },
  }, 'audit-log.ts', ['tokens.ts', 'audit-log.ts', 'audit-panel.ts']),

  'w8-03-ex1': component({
    list: async solution => {
      need(solution, 'routes', 'IssueListPage', 'IssuePage', 'NotFoundPage');
      const view = await visit(solution.routes, '/');
      same(view.url(), '/issues', "Пустой адрес ведёт к списку: { path: '', pathMatch: 'full', redirectTo: 'issues' }.");
      same([view.texts('h1'), links(view, 'li a')], [['Заявки'], ['/issues/ISS-001', '/issues/ISS-002', '/issues/ISS-003', '/issues/ISS-004', '/issues/ISS-005']], "Каждая заявка — ссылка: <a [routerLink]=\"['/issues', issue.id]\">.");
      same(document.title, 'Заявки', 'Заголовок вкладки задаёт поле title маршрута.');
    },
    issue: async solution => {
      const view = await visit(solution.routes, '/issues/ISS-004');
      same([view.texts('h1'), document.title], [['Долго открывается отчёт'], 'Заявка ISS-004'], 'Прямой адрес открывает заявку. Заголовок с номером: title: route => `Заявка ${route.paramMap.get("id")}`.');
      await view.go('/issues/ISS-999');
      same([view.texts('h1'), links(view, '.back')], [['Заявка ISS-999 не найдена'], ['/issues']], 'Адрес подошёл маршруту, но такой заявки нет: скажите об этом и оставьте ссылку на список.');
    },
    next: async solution => {
      const view = await visit(solution.routes, '/issues/ISS-004');
      await view.click('.next');
      same([view.url(), view.texts('h1')], ['/issues/ISS-005', ['Опечатка в письме']], 'Адрес сменился, а содержимое прежнее: Router оставил тот же компонент. Возьмите id из входа, а не из snapshot.');
      same(view.all('.next').length, 0, 'У последней заявки нет ссылки «Следующая».');
    },
    filter: async solution => {
      const view = await visit(solution.routes, '/issues?status=DONE');
      same([view.texts('li'), view.find('select').value], [['Обновить справку', 'Опечатка в письме'], 'DONE'], 'Список и поле следуют адресу. Если список верный, а в поле «Любой», отметьте нужный option через [selected].');
      await view.type('select', 'OPEN');
      same([view.url(), view.texts('li')], ['/issues?status=OPEN', ['Не приходит письмо', 'Фильтр забывает выбор']], 'Выбор меняет адрес: router.navigate([], { queryParams: { status } }).');
      await view.type('select', 'ALL');
      same([view.url(), view.all('li').length], ['/issues', 5], '«Любой» убирает параметр: status: null.');
      await view.go('/issues?status=WRONG');
      same([view.all('li').length, view.find('select').value], [5, 'ALL'], 'В адресе может быть что угодно. Неизвестный статус — это «Любой».');
    },
    'keep-filter': async solution => {
      const view = await visit(solution.routes, '/issues?status=DONE');
      same(links(view, 'li a')[0], '/issues/ISS-002?status=DONE', 'Ссылка на заявку сохраняет фильтр: queryParamsHandling="preserve".');
      await view.click('li a');
      same([links(view, '.back'), links(view, '.next')], [['/issues?status=DONE'], ['/issues/ISS-003?status=DONE']], 'Ссылки «К списку» и «Следующая» тоже сохраняют фильтр.');
    },
    unknown: async solution => {
      const view = await visit(solution.routes, '/nowhere/at/all');
      same([view.texts('h1'), links(view, 'a'), document.title], [['Страница не найдена'], ['/issues'], 'Страница не найдена'], "Остальные адреса ловит { path: '**', … } в конце списка.");
    },
  }, 'routes.ts', ['routes.ts', 'issue-list-page.ts', 'issue-page.ts', 'not-found-page.ts']),

  'w8-04-ex1': component({
    shell: async solution => {
      need(solution, 'routes', 'signedIn', 'adminOnly', 'unsavedChanges', 'issueResolver', 'IssuePage');
      const view = await enter(solution, '/', 'USER');
      same([view.url(), view.all('app-shell').length, view.texts('h1')], ['/issues', 1, ['Заявки']], "Список открывается внутри общей рамки: { path: '', component: AppShell, children: [ … ] }.");
      const shell = view.find('app-shell'); view.find('app-shell input').value = 'письмо';
      await view.click('app-shell a[href="/profile"]');
      same([view.texts('h1'), view.find('app-shell') === shell, view.find('app-shell input').value], [['Профиль'], true, 'письмо'], 'При переходе меняется только страница внутри рамки. Сама рамка остаётся, и текст в поиске не пропадает.');
      await view.go('/login');
      same([view.texts('h1'), view.all('app-shell').length], [['Вход'], 0], 'Страница входа открывается без рамки: её запись стоит отдельно от рамки.');
    },
    'signed-in': async solution => {
      const view = await enter(solution, '/issues/ISS-002/comments');
      same(view.url(), '/login?returnUrl=%2Fissues%2FISS-002%2Fcomments', "Невошедшего guard отправляет на вход и запоминает адрес: createUrlTree(['/login'], { queryParams: { returnUrl: state.url } }).");
      await view.click('login-page button');
      same([view.url(), view.texts('h1')], ['/issues/ISS-002/comments', ['Обновить справку']], 'После входа человек возвращается туда, куда шёл.');
      const other = await enter(solution, '/profile');
      same(other.url(), '/login?returnUrl=%2Fprofile', 'Guard стоит на рамке и поэтому охраняет все её страницы.');
    },
    tabs: async solution => {
      const view = await enter(solution, '/issues/ISS-001', 'USER'), page = view.find('issue-page');
      same([view.texts('description-tab'), view.all('comments-tab').length], [['Письмо о смене пароля не доходит на почту.'], 0], 'По адресу заявки открыто описание. Обсуждение — отдельный вложенный маршрут comments.');
      await view.click('issue-page a[href="/issues/ISS-001/comments"]');
      same([view.url(), view.texts('comments-tab li'), view.all('description-tab').length, view.find('issue-page') === page], ['/issues/ISS-001/comments', ['Проверили адрес', 'Письмо в спаме'], 0, true], 'Вкладка меняется внутри <router-outlet /> страницы заявки, а сама страница остаётся.');
      await view.click('issue-page a[href="/issues/ISS-001"]');
      same(view.all('description-tab').length, 1, 'Ссылка «Описание» возвращает первую вкладку.');
    },
    issue: async (solution, context) => {
      const view = await enter(solution, '/issues/ISS-003', 'USER');
      same(view.texts('h1'), ['Долго открывается отчёт'], 'Заявка приходит из resolver: resolve: { issue: issueResolver }, а у страницы есть вход issue.');
      ok(!/\bISSUES\b|\bfindIssue\b/.test(await sourceOf(context, 'issue-page.ts')), 'Страница всё ещё ищет заявку сама. Она получает готовую во вход issue.');
      await view.go('/issues/ISS-999');
      same(view.texts('h1'), ['Страница не найдена'], "Для неизвестного номера resolver возвращает new RedirectCommand(router.parseUrl('/not-found')).");
    },
    admin: async (solution, context) => {
      const user = await enter(solution, '/admin/users', 'USER');
      same(user.texts('h1'), ['Страница не найдена'], 'Для сотрудника раздела нет: canMatch вернул false, и адрес достался записи **.');
      const admin = await enter(solution, '/admin', 'ADMIN');
      same([admin.url(), admin.texts('h1'), admin.text('users-page'), admin.all('app-shell').length], ['/admin/users', ['Управление'], 'Оля, Павел', 1], 'Администратор видит раздел внутри той же рамки.');
      ok(!/^\s*import\b[^(;]*from\s*['"]\.\/admin\//m.test(await sourceOf(context, 'routes.ts')), "routes.ts всё ещё импортирует раздел сверху, и он попадёт в общий файл сборки. Загружайте его по требованию: loadChildren: () => import('./admin/admin-routes').");
    },
    leave: async solution => {
      let asked = 0, answer = false;
      const view = await enter(solution, '/profile', 'USER', () => { asked++; return answer; });
      await view.type('textarea', 'Новый текст');
      await view.click('app-shell a[href="/issues"]');
      same([asked, view.url(), view.all('textarea').map(field => field.value)], [1, '/profile', ['Новый текст']], 'Текст не сохранён: перед уходом спросите Questions.leave(). Ответ «нет» оставляет страницу и текст.');
      answer = true; await view.click('app-shell a[href="/issues"]');
      same([asked, view.url()], [2, '/issues'], 'Ответ «да» отпускает со страницы.');
      await view.go('/profile'); await view.click('app-shell a[href="/issues"]');
      same([asked, view.url()], [2, '/issues'], 'Без изменений вопрос не нужен.');
    },
  }, 'routes.ts', ['routes.ts', 'guards.ts', 'issue-resolver.ts', 'issue-page.ts'], { library: ['session.ts', 'questions.ts'] }),

  'w8-05-ex1': component({
    address: async solution => {
      need(solution, 'WorkspacePage', 'Preferences', 'COMPACT_KEY');
      const view = await workspace(solution, '/issues?status=OPEN&page=2');
      same([view.titles(), view.text('.place'), view.find('select').value], [['Кнопка за краем экрана', 'Не открывается вложение'], 'Страница 2 из 2', 'OPEN'], 'Статус и страница берутся из адреса: входы status и page.');
      await view.click('.previous');
      same([view.titles()[0], new URL(view.url(), 'http://x').searchParams.get('status')], ['Не приходит письмо', 'OPEN'], "Стрелки меняют адрес и сохраняют статус: queryParamsHandling: 'merge'.");
      await view.click('.next'); await view.type('select', 'DONE');
      same([view.url(), view.titles()], ['/issues?status=DONE', ['Обновить справку', 'Опечатка в письме']], 'Новый статус начинает список сначала: вместе с ним уберите page из адреса.');
      await view.type('select', 'ALL');
      same(view.url(), '/issues', '«Любой» убирает status из адреса.');
    },
    'foreign-values': async solution => {
      const view = await workspace(solution, '/issues?status=WRONG&page=abc');
      same([view.text('.place'), view.find('select').value, view.titles().length], ['Страница 1 из 3', 'ALL', 3], 'Непонятные значения адреса означают первую страницу и любой статус.');
      await view.go('/issues?page=99');
      same([view.text('.place'), view.titles()], ['Страница 3 из 3', ['Не открывается вложение']], 'Номер больше последнего показывает последнюю страницу.');
      await view.go('/issues?page=-4');
      same(view.text('.place'), 'Страница 1 из 3', 'Номер меньше единицы показывает первую страницу.');
    },
    selection: async solution => {
      const view = await workspace(solution, '/issues');
      same(view.chosen(), 'Не приходит письмо', 'Сначала выбрана первая заявка страницы.');
      await view.choose('Фильтр забывает выбор'); await view.go('/issues?status=OPEN');
      same(view.chosen(), 'Фильтр забывает выбор', 'Заявка осталась в списке, значит и выбор остаётся. Прежнее значение linkedSignal получает вторым аргументом computation.');
      await view.go('/issues?status=DONE');
      same(view.chosen(), 'Обновить справку', 'Выбранной заявки больше нет в списке: выберите первую.');
      same(view.all('[aria-pressed=true]').length, 1, 'Выбрана ровно одна строка.');
    },
    draft: async (solution, context) => {
      const view = await workspace(solution, '/issues');
      same(view.draft(), 'Проверить спам', 'Черновик начинается с заметки выбранной заявки.');
      await view.type('textarea', 'Новый текст'); await view.type('input[type=checkbox]', true);
      same(view.draft(), 'Новый текст', 'Плотный вид не должен сбрасывать черновик.');
      await view.choose('Обновить справку');
      same(view.draft(), '', 'У другой заявки — её собственная заметка, а не чужой черновик.');
      await view.type('textarea', 'Готово'); await view.click('.save');
      same([view.draft(), view.find('.save').disabled], ['Готово', true], 'После сохранения черновик равен заметке.');
      await view.choose('Не приходит письмо');
      same(view.draft(), 'Проверить спам', 'Несохранённый черновик первой заявки не вернулся: показана её заметка.');
      ok(!/\beffect\s*\(/.test(await sourceOf(context, 'workspace-page.ts')), 'Не копируйте значения через effect: пока он не выполнился, в копии чужой черновик, и обработчик может его прочитать. Возьмите linkedSignal.');
    },
    preferences: async solution => {
      const view = await workspace(solution, '/issues');
      await view.type('input[type=checkbox]', true);
      same([localStorage.getItem(solution.COMPACT_KEY), view.all('.compact').length], ['true', 1], 'Плотный вид записан в localStorage под ключом COMPACT_KEY.');
      await view.go('/about'); await view.go('/issues');
      same(view.all('.compact').length, 1, 'После возврата на страницу вид прежний: он принадлежит сервису Preferences.');
      const restarted = await workspace(solution, '/issues', 'true');
      same([restarted.all('.compact').length, restarted.find('input[type=checkbox]').checked], [1, true], 'После перезапуска вид читается из localStorage.');
      const broken = await workspace(solution, '/issues', '{"');
      same(broken.all('.compact').length, 0, 'Непонятная запись в хранилище означает обычный вид, а не ошибку.');
    },
  }, 'workspace-page.ts', ['workspace-page.ts', 'preferences.ts']),

  'w8-workshop-ex1': component({
    list: async solution => {
      need(solution, 'appConfig', 'App', 'IssueService', 'selectIssues');
      const view = await tracker(solution, '/');
      same([view.url(), document.title, view.ids()], ['/issues', 'Заявки', NEWEST], 'Пустой адрес ведёт к списку. Сначала новые: порядок по createdAt.');
      same([view.text('.found'), view.all('.issue-row')[0].getAttribute('href')], ['12 заявок', '/issues/ISS-012'], 'Над списком — количество с верным словом, а каждая строка — ссылка на заявку.');
      const row = view.all('.issue-row')[1].textContent;
      ok(['Журнал входов показывает чужие записи', 'Открыта', 'Высокий'].every(text => row.includes(text)), `В строке нужны название, статус и срочность русскими словами. Сейчас: ${row.replace(/\s+/g, ' ').trim()}`);
    },
    filters: async solution => {
      const view = await tracker(solution, '/issues?status=OPEN&priority=HIGH');
      same([view.ids(), view.field('status').value, view.field('priority').value, view.text('.found')], [some(11, 1), 'OPEN', 'HIGH', '2 заявки'], 'Прямой адрес восстанавливает и список, и поля фильтра.');
      await view.type('[name=status]', 'DONE');
      same([view.ids(), view.parameters()], [some(10), { status: 'DONE', priority: 'HIGH' }], 'Новый статус меняет адрес и не трогает срочность.');
      await view.type('[name=priority]', '');
      same([view.ids(), view.parameters()], [some(10, 5, 2), { status: 'DONE' }], '«Любой» убирает параметр из адреса.');
      await view.go('/issues?status=CLOSED&priority=1&sort=random');
      same([view.ids().length, view.field('status').value, view.field('priority').value], [12, '', ''], 'Непонятные значения адреса означают «любой».');
    },
    search: async solution => {
      const view = await tracker(solution, '/issues/ISS-002'); await view.go('/issues?status=OPEN');
      for (const text of ['п', 'пи', 'ПИСЬМО ']) await view.type('[name=q]', text);
      same([view.ids(), view.parameters()['status'], view.field('q').value], [some(1), 'OPEN', 'ПИСЬМО '], 'Поиск не различает регистр, пропускает крайние пробелы и действует вместе со статусом. Набранный пробел из поля не исчезает.');
      await view.back();
      same(decodeURI(view.url()), '/issues/ISS-002', 'Кнопка «Назад» возвращает на прошлую страницу, а не на прошлую букву. Поиск меняет адрес с replaceUrl: true.');
      await view.go('/issues?status=IN_PROGRESS&q=iss-007');
      same([view.ids(), view.field('q').value], [some(7), 'iss-007'], 'Поиск работает и по номеру заявки.');
      await view.type('[name=q]', 'такого нет');
      same([view.ids(), view.all('.empty').length], [[], 1], 'Когда ничего не найдено, покажите .empty с объяснением.');
      await view.click('.empty .reset');
      same([view.ids().length, view.url(), view.all('.empty').length], [12, '/issues', 0], 'Кнопка .reset убирает все фильтры.');
    },
    detail: async solution => {
      const view = await tracker(solution, '/issues/ISS-004');
      same([view.texts('h1'), document.title, view.text('main').includes('Отчёт за год открывается около минуты.')], [['Долго открывается годовой отчёт'], 'Заявка ISS-004', true], 'Прямой адрес открывает заявку с названием и описанием. Номер стоит в заголовке вкладки.');
      await view.go('/issues/ISS-006');
      same(view.texts('h1'), ['Кнопка уходит за край экрана'], 'Адрес сменился, а страница осталась прежней: id должен приходить во вход.');
      await view.go('/issues/ISS-404');
      same([view.text('main').includes('ISS-404 не найдена'), view.all('.back').length], [true, 1], 'Неизвестный номер: «Заявка ISS-404 не найдена» и ссылка .back.');
      await view.go('/nothing/here');
      same([view.texts('h1'), view.all('main a[href="/issues"]').length], [['Страница не найдена'], 1], 'Неизвестный адрес ловит запись **.');
    },
    shared: async solution => {
      const view = await tracker(solution, '/issues?status=OPEN');
      same(view.text('.open-count'), 'Открыто: 6', 'Рамка показывает, сколько всего открытых заявок.');
      await view.click(view.all('.issue-row')[0]);
      const press = label => view.click(view.all('main button').find(button => button.textContent.trim() === label) ?? 'button.нет');
      await press('Закрыта');
      same([view.text('.open-count'), view.text('.meta .status')], ['Открыто: 5', 'Закрыта'], 'Статус сменился: об этом знают и страница, и счётчик в рамке. Оба читают один сервис.');
      await view.click('.back');
      same([view.parameters(), view.ids()], [{ status: 'OPEN' }, some(9, 8, 6, 3, 1)], 'Возврат сохраняет фильтр, а закрытая заявка из него ушла.');
      const { core } = await testing(), service = view.inject(solution.IssueService);
      ok(core.isSignal(service.issues) && typeof service.issues.set !== 'function', 'issues отдают наружу только для чтения: asReadonly().');
    },
    sort: async solution => {
      const view = await tracker(solution, '/issues?status=OPEN');
      await view.type('[name=sort]', 'title');
      same([view.ids(), view.parameters()], [some(8, 9, 11, 6, 1, 3), { status: 'OPEN', sort: 'title' }], 'Порядок по названию — русский алфавит: «Ёлочки» стоят рядом с «е», а не в начале. Он тоже хранится в адресе.');
      await view.type('[name=sort]', 'priority');
      same(view.ids(), some(11, 1, 8, 3, 9, 6), 'Срочные первыми, а среди одинаково срочных — новые.');
      await view.type('[name=sort]', 'new');
      same([view.ids(), view.parameters()], [some(11, 9, 8, 6, 3, 1), { status: 'OPEN' }], 'Обычный порядок в адрес не пишут.');
      unchanged(issues => solution.selectIssues(issues, { status: null, priority: null, q: '', sort: 'title' }), structuredClone(view.inject(solution.IssueService).issues()), 'selectIssues изменила исходный массив. sort переставляет элементы на месте: сортируйте копию или результат filter.');
    },
  }, 'src/app/app.config.ts', ['app.config.ts', 'app.routes.ts', 'app.ts', 'app.html', 'issue.service.ts', 'issue-query.ts', 'issues-list.ts', 'issues-list.html', 'issue-detail.ts', 'issue-detail.html', 'not-found.ts', 'issue-query.spec.ts'].map(file => `src/app/${file}`)),
};
