// Stand-in for the browser's EventSource, which jsdom does not have. The check plays the server and the network.

const CONNECTING = 0, OPEN = 1, CLOSED = 2;

/** `sources` are all the connections the learner's code has opened, `alive` — those it has not closed. */
export async function withEvents(action) {
  const sources = [], before = [globalThis.EventSource, globalThis.window?.EventSource];
  class EventSource {
    static CONNECTING = CONNECTING; static OPEN = OPEN; static CLOSED = CLOSED;
    CONNECTING = CONNECTING; OPEN = OPEN; CLOSED = CLOSED;
    readyState = CONNECTING; onopen = null; onmessage = null; onerror = null; withCredentials = false; #listeners = new Map();
    constructor(url) { this.url = String(url); sources.push(this); }
    addEventListener(type, listener) { this.#listeners.set(type, [...(this.#listeners.get(type) ?? []), listener]); }
    removeEventListener(type, listener) { this.#listeners.set(type, (this.#listeners.get(type) ?? []).filter(other => other !== listener)); }
    close() { this.readyState = CLOSED; }

    /** The server has answered. */
    accept() { if (this.readyState !== CONNECTING) throw new Error('Проверка открывает соединение, которое уже закрыто.'); this.readyState = OPEN; this.#tell('open'); }
    send(name, data = 'ok') { if (this.readyState !== OPEN) throw new Error('Проверка шлёт событие в закрытое соединение.'); this.#tell(name, { data: typeof data === 'string' ? data : JSON.stringify(data) }); }
    /** The network failed: the browser itself will try again. */
    drop() { this.readyState = CONNECTING; this.#tell('error'); }
    /** The server refused: the browser gives up. */
    refuse() { this.readyState = CLOSED; this.#tell('error'); }
    #tell(type, more) { const event = { type, target: this, currentTarget: this, ...more }; this[`on${type}`]?.(event); for (const listener of this.#listeners.get(type) ?? []) if (typeof listener === 'function') listener(event); else listener.handleEvent(event); }
  }
  globalThis.EventSource = EventSource; if (globalThis.window) window.EventSource = EventSource;
  try { return await action({ sources, last: () => sources.at(-1) ?? (() => { throw new Error('Соединение с сервером не открыто: new EventSource(…) не вызван.'); })(), get alive() { return sources.filter(source => source.readyState !== CLOSED).length; } }); }
  finally { [globalThis.EventSource] = before; if (globalThis.window) [, window.EventSource] = before; }
}

/** Hides the browser tab or shows it again. */
export function showTab(visible) {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visible ? 'visible' : 'hidden' }); Object.defineProperty(document, 'hidden', { configurable: true, get: () => !visible });
  document.dispatchEvent(new Event('visibilitychange'));
}
