// Helpers for exercises whose result is a page: find what the user sees, act as the user acts.

/** Where the learner's code failed: file and line without the tool's own frames. */
function place(error) {
  const frame = /([\w.-]+\.(?:mjs|js|ts))(?:\?visit=\d+)?:(\d+):(\d+)/.exec((error.stack ?? '').split('\n').slice(1).join('\n'));
  return frame ? ` (${frame[1]}:${frame[2]})` : '';
}
const describe = error => `${error?.name ?? 'Error'}: ${error?.message ?? error}${error ? place(error) : ''}`;
const clean = text => text.replace(/\s+/g, ' ').trim();

/** Wraps a document part. `problems` collects exceptions of event handlers. */
export function viewOf(root, problems = []) {
  const window = (root.ownerDocument ?? root).defaultView;
  const settle = () => { if (problems.length) throw new Error(`Код страницы остановился с ошибкой: ${describe(problems.shift())}`); };
  const find = target => {
    if (typeof target !== 'string') return target;
    const element = root.querySelector(target);
    if (!element) throw new Error(`На странице нет элемента «${target}».`);
    return element;
  };
  const fire = (element, type, Kind = window.Event, init = {}) => { const event = new Kind(type, { bubbles: true, cancelable: true, ...init }); element.dispatchEvent(event); settle(); return event; };
  return {
    root, window, settle, find,
    has: selector => root.querySelector(selector) !== null,
    all: selector => [...root.querySelectorAll(selector)],
    text: target => clean(find(target).textContent),
    texts: selector => [...root.querySelectorAll(selector)].map(element => clean(element.textContent)),
    /** Finds a button or link by its visible text, as a person does. */
    button(text, within = root) {
      const buttons = [...find(within).querySelectorAll('button, a')], button = buttons.find(element => clean(element.textContent) === text || element.getAttribute('aria-label') === text);
      if (!button) throw new Error(`Нет кнопки «${text}». Сейчас есть: ${buttons.map(element => `«${clean(element.textContent)}»`).join(', ') || 'ни одной'}.`);
      return button;
    },
    click(target) { find(target).click(); settle(); },
    type(target, value) { const element = find(target); element.focus(); element.value = value; fire(element, 'input', window.InputEvent ?? window.Event); },
    /** Select, checkbox or radio: the browser sends input and change. */
    choose(target, value) {
      const element = find(target);
      if (typeof value === 'boolean') element.checked = value;
      else {
        element.value = value;
        if (element.value !== value) throw new Error(`В списке «${typeof target === 'string' ? target : element.id}» нет варианта со значением «${value}».`);
      }
      fire(element, 'input'); fire(element, 'change');
    },
    key(target, key, init = {}) { return fire(find(target), 'keydown', window.KeyboardEvent, { key, ...init }); },
    fire: (target, type, Kind, init) => fire(find(target), type, Kind, init),
    /** Submits as a person: the browser validates first. Returns whether the handler received the event. */
    submit(target) {
      const form = find(target);
      let sent;
      const watch = event => { sent = event; };
      window.addEventListener('submit', watch, { once: true });
      form.requestSubmit(form.querySelector('button:not([type=button]):not([type=reset])') ?? undefined);
      window.removeEventListener('submit', watch); settle();
      if (sent && !sent.defaultPrevented) throw new Error('После отправки страница перезагрузилась бы: в обработчике submit нужен event.preventDefault().');
      return Boolean(sent);
    },
  };
}

/**
 * Opens the learner's page and fails with a clear reason if its script does not start.
 * Only the page opened last is alive: its window is the global one, so finish with a page before opening the next.
 */
export async function openPage(page, options) {
  const { document, window, problems } = await page.open(options);
  if (problems.length) throw new Error(`Скрипт страницы не запустился: ${describe(problems[0])}`);
  return { ...viewOf(document, problems), document, window };
}
