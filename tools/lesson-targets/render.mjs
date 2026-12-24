// Helpers for component exercises. The loader has already prepared jsdom and TestBed.
export async function testing() {
  const [{ TestBed }, core] = await Promise.all([import('@angular/core/testing'), import('@angular/core')]);
  return { TestBed, core };
}

function wrap(fixture) {
  const element = fixture.nativeElement;
  const find = selector => {
    const found = element.querySelector(selector) ?? document.querySelector(selector);
    if (!found) throw new Error(`На странице нет элемента ${selector}. Сейчас отрисовано: ${element.innerHTML.replace(/<!--[\s\S]*?-->/g, '').replace(/\s+/g, ' ').trim().slice(0, 400) || '(пусто)'}`);
    return found;
  };
  const view = {
    fixture, element, component: fixture.componentInstance, find,
    all: selector => [...element.querySelectorAll(selector)],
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
  return render(Host, { providers });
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
