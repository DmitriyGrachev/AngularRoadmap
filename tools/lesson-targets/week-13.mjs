// Week 13: an old application, tests and independent changes.
import { readFile, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { ok, same, tick } from './define.mjs';
import { desk } from './legacy.mjs';
import { component } from './render.mjs';
import { ownSpecs, specSuite } from './suites.mjs';

const LEGACY = {
  code: [
    'core/base.component.ts', 'core/issue-api.service.ts', 'core/message.service.ts', 'core/models.ts',
    'queue/queue-filter.component.html', 'queue/queue-filter.component.ts', 'queue/queue-page.component.html', 'queue/queue-page.component.ts', 'queue/queue-store.service.ts', 'queue/queue-table.component.html', 'queue/queue-table.component.ts', 'queue/queue.module.ts',
    'shared/age.pipe.ts', 'shared/shared.module.ts', 'shared/status-badge.component.ts', 'shared/status-name.pipe.ts', 'summary/summary.component.ts',
  ].map(file => `src/app/${file}`),
  /** Files that exist before the migration only, and the one that appears with it. */
  optional: ['app.module.ts', 'app-routing.module.ts', 'core/base.component.ts', 'queue/queue.module.ts', 'shared/shared.module.ts', 'app.config.ts', 'app.routes.ts', 'queue/queue.routes.ts'].map(file => `src/app/${file}`),
};
const old = (checks, options = {}) => component(checks, 'src/app/app.component.ts', ['src/app/app.component.ts', ...LEGACY.code, ...options.files ?? []], { optional: LEGACY.optional, zone: true, ...options, files: undefined });

/** What must not remain after the migration: [what to find, where, what it was, what replaces it]. */
const REMAINS = [
  [/@NgModule\b/, '@NgModule', 'у компонентов свой imports, а сервисы и адреса объявляет app.config.ts'],
  [/\*ng(If|For|SwitchCase|SwitchDefault)\b/, 'структурная директива', '@if, @for, @switch'],
  [/@(Input|Output)\(/, '@Input или @Output', 'input() и output()'],
  [/constructor\(\s*(private|public|protected|readonly)\b/, 'зависимость в constructor', 'поле с inject()'],
  [/\bBehaviorSubject\b/, 'BehaviorSubject', 'signal() и asReadonly()'],
  [/\bdestroy\$|\bextends BaseComponent\b/, 'ручная отписка', 'takeUntilDestroyed() или toSignal()'],
  [/\b(provideZoneChangeDetection|NgZone)\b/, 'zone.js', 'сигналы: о переменах Angular узнаёт от них'],
  [/\b(HttpClientModule|importProvidersFrom|RouterModule|BrowserModule)\b/, 'модуль библиотеки', 'provideHttpClient() и provideRouter()'],
];

/** One answer of the map: the learner gets a place to look at instead of the right name. */
const answered = (actual, right, question, place) => ok(actual === right, actual ? `${question}: «${actual}» — не то. ${place}` : `${question}: ответа пока нет. ${place}`);

const SPECS = ['shared/age.pipe.spec.ts', 'queue/queue-store.service.spec.ts', 'queue/queue-table.component.spec.ts'].map(file => `src/app/${file}`);

export const week13 = {
  'w13-01-ex1': old({
    'map-route': ({ map }) => {
      answered(map.route, 'AppRoutingModule', '1. Модуль с адресом /queue', 'Найдите в коде строку \'queue\' рядом со словом path.');
      answered(map.page, 'QueuePageComponent', '2. Компонент страницы', 'loadChildren отдаёт модуль, а не компонент. Откройте этот модуль и прочитайте его forChild.');
    },
    'map-data': ({ map }) => {
      answered(map.owner, 'QueueStoreService', '3. Владелец списка', 'Страница получает его в constructor и читает у него state$.');
      answered(map.request, 'IssueApiService.list', '4. Запрос списка', 'Найдите в коде адрес /api/issues и метод HttpClient get.');
      answered(map.badge, 'SharedModule', '5. Модуль с тегом <status-badge>', 'Таблица объявлена в QueueModule. Посмотрите, какой из его imports экспортирует StatusBadgeComponent.');
    },
    'map-take': ({ map }) => {
      const right = ['QueuePageComponent.onTake', 'QueueStoreService.take', 'IssueApiService.setStatus'];
      for (const [index, name] of right.entries()) answered(map.take[index], name, `6. Кнопка «Взять», шаг ${index + 1}`, ['Таблица только сообщает о нажатии. Кто слушает (take)?', 'Кого зовёт обработчик страницы?', 'Кто знает адрес сервера и отправляет PATCH?'][index]);
      ok(map.take.length === 3, `6. Кнопка «Взять»: до запроса три метода, у вас ${map.take.length}.`);
    },
    'map-behaviour': ({ map }) => {
      answered(map.filterSurvives === null ? '' : String(map.filterSurvives), 'true', '7. Судьба отбора', 'Отбор хранит не страница. Кто его хранит и сколько он живёт? Проверьте в браузере.');
      answered(map.previousRequest ?? '', 'отменён', '8. Судьба прежнего запроса', 'Прочитайте в QueueStoreService.load всё, что стоит перед новым запросом.');
    },
    age: async solution => {
      const view = await desk(solution); await view.answer('/api/issues');
      const cells = [...view.row('ISS-032').cells].map(cell => cell.textContent.trim());
      ok(cells.some(text => /^\d+ (дн\.|ч|мин)$/.test(text)), `В строке нет возраста заявки: ${cells.map(text => `«${text}»`).join(', ')}. Нужен готовый AgePipe и поле createdAt.`);
      same(view.all('thead th').length, view.row('ISS-032').cells.length, 'У новой колонки нужен заголовок: число th и td должно совпадать.');
    },
    release: async solution => {
      const view = await desk(solution); await view.answer('/api/issues');
      same([view.buttons('ISS-032'), view.buttons('ISS-029'), view.buttons('ISS-030')], [['Взять'], ['Вернуть'], []], 'Кнопки в строках: открытая заявка, заявка в работе, закрытая.');
      await view.press('ISS-029', 'Вернуть');
      same(view.writes(), [['PATCH', '/api/issues/ISS-029', { status: 'OPEN' }]], '«Вернуть» отправляет один запрос с прежним статусом OPEN.');
      await view.answer('/api/issues/ISS-029');
      ok(view.message().includes('ISS-029'), `После ответа нужно сообщение с номером заявки. Сейчас: «${view.message()}».`);
      await view.press('ISS-025', 'Вернуть'); await view.answer('/api/issues/ISS-025', 500);
      ok(/ISS-025.*не получилось/i.test(view.message()), `Отказ сервера тоже нужно показать. Сейчас: «${view.message()}».`);
    },
    kept: async solution => {
      const view = await desk(solution); await view.answer('/api/issues'); await view.press('ISS-032', 'Взять');
      same(view.writes(), [['PATCH', '/api/issues/ISS-032', { status: 'IN_PROGRESS' }]], '«Взять» работает по-прежнему.');
      await view.choose('status', 'DONE');
      same(view.asked().at(-1).status, 'DONE', 'Отбор по статусу уходит в запрос по-прежнему.');
    },
  }, { files: ['map.ts'] }),
  'w13-02-ex1': old({
    page: async solution => {
      const view = await desk(solution); await view.answer('/api/issues');
      for (let turn = 0; turn < 3; turn++) { await view.click('.next'); await view.answer('/api/issues'); }
      same(view.asked().at(-1).page, '3', 'Кнопка «→» листает по одной странице.');
      await view.choose('status', 'DONE');
      same(view.asked().at(-1), { page: '0', size: '10', status: 'DONE' }, 'Обращение 1. Новый отбор начинается с первой страницы: прежней в нём может не быть.');
      await view.answer('/api/issues'); same(view.rows().length, 10, 'Закрытые заявки видны.');
      await view.choose('status', 'OPEN'); await view.answer('/api/issues'); await view.click('.next'); await view.answer('/api/issues');
      same(view.asked().at(-1), { page: '1', size: '10', status: 'OPEN' }, 'Листание сохраняет отбор.');
      await view.choose('q', 'пароль'); await tick(340);
      same(view.asked().at(-1), { page: '0', size: '10', status: 'OPEN', q: 'пароль' }, 'Соседний случай: поиск — тоже новый отбор.');
    },
    row: async solution => {
      const view = await desk(solution); await view.answer('/api/issues'); await view.press('ISS-032', 'Взять'); await view.answer('/api/issues/ISS-032');
      ok(view.row('ISS-032')?.textContent.includes('В работе'), `Обращение 2. Сервер ответил, сообщение показано, а в строке прежний статус: «${view.row('ISS-032')?.textContent.replace(/\s+/g, ' ').trim()}».`);
      same(view.buttons('ISS-032'), ['Вернуть'], 'Обращение 2. Вместе со статусом меняется и кнопка.');
      await view.press('ISS-032', 'Вернуть'); await view.answer('/api/issues/ISS-032');
      same(view.buttons('ISS-032'), ['Взять'], 'Соседний случай: «Вернуть» перерисовывает строку так же.');
      await view.press('ISS-031', 'Взять'); await view.answer('/api/issues/ISS-031', 500);
      same(view.buttons('ISS-031'), ['Взять'], 'Отказ сервера строку не меняет.');
    },
    requests: async solution => {
      const view = await desk(solution); await view.answer('/api/issues');
      const extra = async () => { const before = view.asked().length; await view.comeBack(); return view.asked().length - before; };
      same(await extra(), 1, 'Возврат на вкладку обновляет очередь одним запросом.'); await view.answer('/api/issues');
      for (let turn = 0; turn < 2; turn++) { await view.go('/summary'); await view.go('/queue'); await view.answer('/api/issues'); }
      same(await extra(), 1, 'Обращение 3. Человек дважды уходил в сводку и возвращался. Одно событие — один запрос.'); await view.answer('/api/issues');
      await view.go('/summary');
      same(await extra(), 0, 'Обращение 3. На сводке очереди нет, и запрашивать её некому.');
    },
    seconds: async solution => {
      const view = await desk(solution); await view.answer('/api/issues');
      const shown = () => /\d+/.exec(view.text('.fresh'))?.[0];
      same(shown(), '0', 'Сразу после ответа данные свежие.');
      await tick(2150);
      same(shown(), '2', 'Обращение 4. Прошло две секунды, а человек ничего не трогал.');
      await view.comeBack(); await view.answer('/api/issues');
      same(shown(), '0', 'Новые данные начинают счёт заново.');
    },
  }, { startFrom: 'w13-01-ex1' }),
  'w13-03-ex1': component(specSuite({
    application: 'w13-02-ex1', spec: SPECS, minimum: 8, zone: true, depth: 2,
    broken: {
      rounding: ['неполный час отбрасывается: 119 минут — это «1 ч».', 'src/app/shared/age.pipe.ts', 'Math.floor(passed / HOUR)', 'Math.round(passed / HOUR)'],
      boundary: ['ровно 60 минут — уже «1 ч», а не «60 мин».', 'src/app/shared/age.pipe.ts', 'passed < HOUR', 'passed <= HOUR'],
      merge: ['load({ page }) меняет страницу и сохраняет отбор.', 'src/app/queue/queue-store.service.ts', '{ ...this.state.value.query, ...changes }', "{ status: '' as const, q: '', page: 0, ...changes }"],
      cancel: ['новый запрос списка отменяет прежний.', 'src/app/queue/queue-store.service.ts', 'this.request?.unsubscribe();', ''],
      same: ['после «Взять» список — новый массив: иначе таблица его не перерисует.', 'src/app/queue/queue-store.service.ts', 'this.state.next({ ...state, items: state.items.map(item => item.id === saved.id ? saved : item) });', 'Object.assign(state.items.find(item => item.id === saved.id) ?? {}, saved); this.state.next(state);'],
      silent: ['если «Взять» не удалось, человек видит сообщение.', 'src/app/queue/queue-store.service.ts', 'error: () => this.messages.show(`${id}: не получилось. Попробуйте ещё раз.`)', 'error: () => {}'],
      buttons: ['у закрытой заявки кнопок нет.', 'src/app/queue/queue-table.component.html', `*ngIf="issue.status === 'IN_PROGRESS'"`, `*ngIf="issue.status !== 'OPEN'"`],
      row: ['таблица сообщает номер той строки, где нажали.', 'src/app/queue/queue-table.component.html', 'take.emit(issue.id)', 'take.emit(issues[0].id)'],
    },
  }), 'src/app/app.component.ts', SPECS, { optional: LEGACY.optional, zone: true, startFrom: 'w13-02-ex1', timeoutMs: 60000 }),
};

/** What stages 1 and 2 promised. The migration must not change any of it. */
const { page, row, requests, seconds } = week13['w13-02-ex1'].checks, { age, release, kept } = week13['w13-01-ex1'].checks;
const survivors = LEGACY.code.filter(file => !LEGACY.optional.includes(file));
Object.assign(week13, {
  'w13-04-ex1': component({
    modern: async (solution, context) => {
      const folder = dirname(context.solutionFile), files = (await readdir(folder, { recursive: true })).filter(file => /\.(ts|html)$/.test(file) && !file.endsWith('.spec.ts'));
      const found = [];
      for (const file of files) {
        const lines = (await readFile(join(folder, file), 'utf8')).replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, text => text.replace(/[^\n]/g, ' ')).split('\n').map(line => line.replace(/(^|\s)\/\/.*/, ''));
        for (const [pattern, name, instead] of REMAINS) { const at = lines.findIndex(line => pattern.test(line)); if (at >= 0) found.push(`    ${file.replaceAll('\\', '/')}:${at + 1} — ${name}. Вместо: ${instead}.`); }
      }
      ok(!found.length, `Осталась прежняя запись:\n${found.slice(0, 8).join('\n')}${found.length > 8 ? `\n    …и ещё мест: ${found.length - 8}` : ''}`);
    },
    page, row, requests, seconds, age, release, kept,
    summary: async solution => {
      const view = await desk(solution, '/summary');
      ok(view.text('main').includes('Загружаем'), 'Пока сервер молчит, на сводке «Загружаем…».');
      await view.answer('/api/summary');
      same(view.texts('.summary li').map(text => text.replace(/\s+/g, '')), ['Открыта15', 'Вработе7', 'Закрыта10'], 'Сводка показывает ответ сервера. Без zone.js обычное поле экран не меняет.');
    },
    lifetime: async solution => {
      const view = await desk(solution); await view.answer('/api/issues'); await view.choose('status', 'OPEN'); await view.answer('/api/issues');
      await view.go('/summary'); await view.go('/queue');
      same(view.asked().at(-1).status, 'OPEN', 'Прежде отбор переживал уход в сводку: хранилище жило дольше страницы. Проверьте, где оно объявлено теперь.');
      await view.answer('/api/issues', 500); ok(view.all('.failed').length === 1, 'Отказ сервера виден по-прежнему.');
    },
    tests: ownSpecs([...SPECS, 'src/app/queue/queue-filter.component.spec.ts'], { minimum: 10, depth: 2 }),
  }, 'src/app/app.component.ts', ['src/main.ts', 'src/app/app.component.ts', 'src/app/app.component.html', ...survivors, ...SPECS, 'src/app/queue/queue-filter.component.spec.ts'], {
    optional: LEGACY.optional, startFrom: 'w13-03-ex1', creates: ['src/app/app.config.ts', 'src/app/app.routes.ts', 'src/app/queue/queue.routes.ts'], timeoutMs: 60000,
  }),
});
