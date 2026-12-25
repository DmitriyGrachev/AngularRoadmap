// Helpers for component exercises. The loader has already prepared jsdom and TestBed.
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { target } from './define.mjs';

/** Registers an exercise whose files are Angular components, directives, pipes or services. */
export const component = (checks, file, editablePaths = [file], options = {}) => target(Object.fromEntries(Object.entries(checks).map(([name, check]) => [name, closing(check)])), { kind: 'component', file, editablePaths, ...options });
/** What a check has opened is closed together with it: a timer left by the page would go off during the next check, and that one would be blamed. */
const closing = check => async (...given) => {
  let failed = true;
  try { await check(...given); failed = false; }
  finally {
    const { TestBed } = await testing();
    try { TestBed.resetTestingModule(); document.body.replaceChildren(); } catch (error) { if (!failed) throw error; }
  }
};
/** Text of the learner's file without comments. */
export const sourceOf = async (context, file) => (await readFile(join(dirname(context.solutionFile), file), 'utf8')).replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|^\s*\/\/.*$/gm, '');

export async function testing() {
  const [{ TestBed }, core] = await Promise.all([import('@angular/core/testing'), import('@angular/core')]);
  return { TestBed, core };
}

/** Nobody sees what is inside a closed dialog, so a check does not see it either. */
const seen = item => !item.parentElement?.closest('dialog:not([open])');

function wrap(fixture) {
  const element = fixture.nativeElement;
  const find = selector => {
    const found = [...element.querySelectorAll(selector)].find(seen) ?? [...document.querySelectorAll(selector)].find(seen);
    // In a whole application the page itself says more than its header.
    const page = element.querySelector('main') ?? element;
    if (!found) throw new Error(`На странице нет элемента ${selector}. Сейчас отрисовано: ${page.innerHTML.replace(/<!--[\s\S]*?-->| _ng\w+-[\w-]+=""/g, '').replace(/\s+/g, ' ').trim().slice(0, 400) || '(пусто)'}`);
    return found;
  };
  const view = {
    fixture, element, component: fixture.componentInstance, find,
    all: selector => [...element.querySelectorAll(selector)].filter(seen),
    text: selector => (selector ? find(selector) : element).textContent.replace(/\s+/g, ' ').trim(),
    texts: selector => view.all(selector).map(item => item.textContent.replace(/\s+/g, ' ').trim()),
    stable: () => fixture.whenStable(),
    async set(inputs) { setInputs(fixture, inputs); await fixture.whenStable(); },
    async click(selector) { (typeof selector === 'string' ? find(selector) : selector).click(); await fixture.whenStable(); },
    async type(selector, value) {
      const field = typeof selector === 'string' ? find(selector) : selector;
      if (field.type === 'checkbox' || field.type === 'radio') field.checked = value; else field.value = value;
      field.dispatchEvent(new Event('input', { bubbles: true })); field.dispatchEvent(new Event('change', { bubbles: true }));
      await fixture.whenStable();
    },
    async key(selector, key, options = {}) {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options });
      (typeof selector === 'string' ? find(selector) : selector).dispatchEvent(event); await fixture.whenStable(); return event;
    },
    destroy: () => fixture.destroy(),
  };
  return view;
}

function setInputs(fixture, inputs) {
  for (const [name, value] of Object.entries(inputs)) {
    try { fixture.componentRef.setInput(name, value); } catch (error) {
      if (!/NG0?303/.test(error.message)) throw error;
      throw new Error(`У компонента ${fixture.componentInstance.constructor.name} нет входа ${name}. Объявите его через input() или input.required().`);
    }
  }
}

/** Renders the learner's component with inputs, the way a parent would. */
export async function render(component, { inputs = {}, providers = [], imports = [] } = {}) {
  const { TestBed } = await testing();
  TestBed.resetTestingModule(); document.body.replaceChildren();
  TestBed.configureTestingModule({ providers, imports });
  const fixture = TestBed.createComponent(component);
  setInputs(fixture, inputs);
  await fixture.whenStable();
  return wrap(fixture);
}

/** Renders a small parent template around the learner's components, directives or pipes. */
export async function host(template, { imports = [], fields = {}, providers = [] } = {}) {
  const { core } = await testing();
  const Host = core.Component({ selector: 'test-host', template, imports })(class { constructor() { Object.assign(this, fields); } });
  try { return await render(Host, { providers }); } catch (error) {
    const [, property, tag] = /Can't bind to '([^']+)' since it isn't a known property of '([^']+)'/.exec(error.message) ?? [];
    if (!property) throw error;
    throw new Error(`У <${tag}> нет входа ${property}. Объявите его через input() или model() и проверьте selector.`);
  }
}

/** A guard that always answers with an address never lets a page open: the browser tab freezes, and so would the check. */
async function endless(router) {
  const { NavigationCancel, NavigationCancellationCode, NavigationEnd } = await import('@angular/router');
  let redirects = 0, fail; const stopped = new Promise((_, reject) => { fail = reject; }); stopped.catch(() => {});
  router.events.subscribe(event => {
    if (event instanceof NavigationEnd) redirects = 0;
    if (!(event instanceof NavigationCancel) || event.code !== NavigationCancellationCode.Redirect || ++redirects < 20) return;
    fail(new Error(`Router перенаправляет без конца, последний адрес — ${decodeURIComponent(event.url)}. В браузере такая вкладка зависнет. Когда исправлять уже нечего, guard отвечает true.`)); router.dispose();
  });
  return { stopped }; // a bare promise would make the caller wait for it
}

/** Opens the learner's routes at an address, the way a browser would. `go` moves on, `back` is the browser button, `url` tells where the page is now. `prepare` runs before the first navigation.
 * With `wait: false` the page is returned while it is still opening: a guard may be waiting for an answer that the check is going to give. */
export async function visit(routes, url, { providers = [], inherit = 'emptyOnly', prepare = () => {}, wait = true } = {}) {
  const { TestBed } = await testing();
  const [{ provideRouter, Router, withComponentInputBinding, withRouterConfig }, { RouterTestingHarness }, { Location }] = await Promise.all([import('@angular/router'), import('@angular/router/testing'), import('@angular/common')]);
  TestBed.resetTestingModule(); document.body.replaceChildren();
  TestBed.configureTestingModule({ providers: [provideRouter(routes, withComponentInputBinding(), withRouterConfig({ paramsInheritanceStrategy: inherit })), ...providers] });
  const { fixture } = await RouterTestingHarness.create(), router = TestBed.inject(Router), view = wrap(fixture);
  const { stopped } = await endless(router);
  Object.assign(view, {
    router, inject: token => TestBed.inject(token), url: () => router.url,
    async go(address) { await Promise.race([router.navigateByUrl(address), stopped]); await fixture.whenStable(); },
    async back() { TestBed.inject(Location).back(); await new Promise(done => setTimeout(done, 5)); await fixture.whenStable(); },
  });
  await prepare(view);
  router.setUpLocationChangeListener(); // without it the router does not hear the browser buttons
  const opened = view.go(url);
  if (wait) await opened; else await new Promise(done => setTimeout(done, 20));
  return Object.assign(view, { opened: () => opened });
}

/** Starts the learner's whole application at an address: its frame, its routes and its own providers. `back` is the browser button. `wait` as in visit().
 * An old application brings its root NgModule in `imports`. */
export async function openApp(App, config, url, { providers = [], imports = [], wait = true } = {}) {
  const { TestBed } = await testing();
  const [{ Router }, { Location }, { MOCK_PLATFORM_LOCATION_CONFIG }] = await Promise.all([import('@angular/router'), import('@angular/common'), import('@angular/common/testing')]);
  TestBed.resetTestingModule(); document.body.replaceChildren(); document.title = '';
  TestBed.configureTestingModule({ imports, providers: [...config.providers, { provide: MOCK_PLATFORM_LOCATION_CONFIG, useValue: { startUrl: `http://localhost${url}`, appBaseHref: '/' } }, ...providers] });
  const view = wrap(TestBed.createComponent(App)), router = TestBed.inject(Router), { stopped } = await endless(router);
  router.initialNavigation();
  if (wait) await Promise.race([view.stable(), stopped]); else await new Promise(done => setTimeout(done, 20));
  return Object.assign(view, {
    router, inject: token => TestBed.inject(token), url: () => router.url,
    async go(address) { await Promise.race([router.navigateByUrl(address), stopped]); await view.stable(); },
    async back() { TestBed.inject(Location).back(); await new Promise(done => setTimeout(done, 5)); await view.stable(); },
  });
}

/** Collects everything an output (or a model) of the rendered component emits. */
export function emitted(view, name) {
  const output = view.component[name], values = [];
  if (typeof output?.subscribe !== 'function') throw new Error(`У компонента ${view.component.constructor.name} нет события ${name}. Объявите его через output().`);
  output.subscribe(value => values.push(value));
  return values;
}

/** Members promised by the README: signals, computed values and methods are all callable. */
export function members(object, ...names) {
  for (const name of names) if (typeof object[name] !== 'function') throw new Error(`В классе ${object.constructor.name} нет ${name}. Имена перечислены в README.`);
  return object;
}

/** A fresh application: services provided in root are created anew. */
export async function service(token, ...providers) {
  const { TestBed } = await testing();
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers });
  return TestBed.inject(token);
}
