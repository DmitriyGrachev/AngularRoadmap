// practice/legacy-desk for the checks of week 13: an NgModule application with zone.js, later migrated by the learner.
import { need, ok, tick } from './define.mjs';
import { openApp } from './render.mjs';
import { server } from './server.mjs';

/** The learner's application opened at an address. Every answer waits for the check. */
export async function desk(solution, url = '/queue', options = {}) {
  need(solution, 'AppComponent'); ok(solution.AppModule || solution.appConfig, 'Не найден ни AppModule в app.module.ts, ни appConfig в app.config.ts: приложение нечем запустить.');
  if (solution.AppModule && typeof Zone === 'undefined') throw new Error('Приложение всё ещё запускает AppModule. Перенесите запуск в app.config.ts и удалите модуль.');
  const http = await server({ hold: true, ...options });
  const view = await openApp(solution.AppComponent, solution.AppModule ? { providers: [] } : solution.appConfig, url, { imports: solution.AppModule ? [solution.AppModule] : [], providers: http.providers, wait: false });
  // A zone waits for a refresh request; without zones the fixture already follows the application.
  if (solution.AppModule) view.fixture.autoDetectChanges(true);
  // whenStable() would wait for ever: a ticking timer inside the zone keeps the application unstable.
  const settle = async () => { for (let turn = 0; turn < 4; turn++) await tick(3); };
  const label = button => button.textContent.trim();
  Object.assign(view, {
    http, stable: settle,
    async click(target) { (typeof target === 'string' ? view.find(target) : target).click(); await settle(); },
    async choose(field, value) { const control = view.find(`[name="${field}"]`); control.value = value; control.dispatchEvent(new Event(control.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); await settle(); },
    /** Answers the last request of this kind; without an argument the teaching server decides. */
    async answer(path, given) {
      const found = http.waiting().findLast(entry => entry.path === path);
      if (!found) throw new Error(`Нет запроса ${path}, который ждёт ответа. Сейчас ждут: ${http.waiting().map(entry => `${entry.method} ${entry.url}`).join(', ') || 'никакие'}.`);
      if (given === 500) found.fail(500); else found.answer(given); await settle(); return found;
    },
    rows: () => view.all('tbody tr'),
    row: id => view.rows().find(row => row.textContent.includes(id)),
    async press(id, name) {
      const row = view.row(id); ok(row, `В таблице нет заявки ${id}.`);
      const button = [...row.querySelectorAll('button')].find(item => label(item) === name);
      ok(button, `В строке ${id} нет кнопки «${name}». Сейчас там: ${[...row.querySelectorAll('button')].map(item => `«${label(item)}»`).join(', ') || 'нет кнопок'}.`);
      button.click(); await settle();
    },
    buttons: id => [...view.row(id)?.querySelectorAll('button') ?? []].map(label),
    message: () => view.all('.message').map(item => item.textContent.replace('×', '').replace(/\s+/g, ' ').trim()).join(),
    asked: () => http.requests.filter(entry => entry.path === '/api/issues' && entry.method === 'GET').map(entry => entry.query),
    writes: () => http.requests.filter(entry => entry.method !== 'GET').map(({ method, path, body }) => [method, path, body]),
    /** The person looked away from the tab and came back. */
    async comeBack() { document.dispatchEvent(new Event('visibilitychange')); await settle(); },
    async go(address) { view.router.navigateByUrl(address); await view.waitFor(() => view.url() === address); },
    async waitFor(condition) { for (let turn = 0; turn < 60 && !condition(); turn++) await tick(10); await settle(); },
  });
  await view.waitFor(() => view.element.querySelector('main router-outlet + *'));
  return view;
}
