import { need, ok, same, thrown, tick } from './define.mjs';
import { component, emitted, host, members, render, sourceOf, testing, visit } from './render.mjs';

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
};
