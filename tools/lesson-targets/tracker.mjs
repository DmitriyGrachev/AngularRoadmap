// The learner's tracker for the checks of its stages.
import { tick } from './define.mjs';
import { openApp } from './render.mjs';
import { server } from './server.mjs';

/** The learner's whole tracker opened at an address. Several requests run at once, so an answer names its path. */
export async function tracker(solution, url) {
  const http = await server({ hold: true }), view = await openApp(solution.App, solution.appConfig, url, { providers: http.providers });
  const pending = path => {
    const found = http.waiting().findLast(entry => entry.path === path);
    if (!found) throw new Error(`Нет запроса ${path}, который ждёт ответа. Сейчас ждут: ${http.waiting().map(entry => `${entry.method} ${entry.url}`).join(', ') || 'никакие'}.`);
    return found;
  };
  // The browser's own question. Stage 3 asks it before unsaved changes are lost.
  globalThis.confirm = window.confirm = question => { view.questions.push(question); return view.leaving; };
  return Object.assign(view, {
    questions: [], leaving: true,
    http, field: name => view.find(`[name="${name}"]`),
    ids: () => view.all('.issue-row').map(row => /ISS-\d+/.exec(row.textContent)?.[0]),
    hrefs: selector => view.all(selector).map(link => decodeURI(link.getAttribute('href'))),
    parameters: () => Object.fromEntries(new URL(view.url(), 'http://x').searchParams),
    shown: async (...selectors) => { await view.stable(); return selectors.filter(selector => view.all(selector).length); },
    async answer(path, given) { pending(path).answer(given); await view.stable(); },
    async fail(path, status, message, fieldErrors) { pending(path).fail(status, message, fieldErrors); await view.stable(); },
    async offline(path) { pending(path).offline(); await view.stable(); },
    /** Requests that change data. */
    writes: () => http.requests.filter(entry => entry.method !== 'GET').map(({ method, path, body }) => [method, path, body]),
    /** Queries of all list requests. The usual order may be sent or left out: the server understands both. */
    asked: () => http.requests.filter(entry => entry.path === '/api/issues').map(({ query: { sort, ...query } }) => sort && sort !== 'new' ? { ...query, sort } : query),
    /** From stage 8 on a press goes through the queue of writes: the request leaves a moment later. */
    async press(label) { await view.click(view.all('main button').find(button => button.textContent.trim() === label) ?? `button «${label}»`); await tick(5); await view.stable(); },
  });
}
