// Helpers for streams: outcomes, recorded values, timers that must not stay behind.

/** Subscribes once and waits for the outcome: { value } or { error }. */
export const outcome = request$ => new Promise(done => { let value; request$.subscribe({ next: next => { value = next; }, error: error => done({ error }), complete: () => done({ value }) }); });
/** Subscribes and keeps everything that arrives: { values, unsubscribe }. An error and the end are recorded as text. */
export function listen(source$, show = value => value) {
  const values = [], subscription = source$.subscribe({ next: value => values.push(show(value)), error: error => values.push(`ошибка потока: ${error?.message ?? error}`), complete: () => values.push('конец') });
  return { values, unsubscribe: () => subscription.unsubscribe(), get closed() { return subscription.closed; } };
}

/** Counts timers that are still running, started from now on. Nobody but the learner's code may use timers meanwhile. */
function watchTimers() {
  const { setInterval: start, clearInterval: stop, setTimeout: once, clearTimeout: cancel } = globalThis, running = new Set();
  globalThis.setInterval = (action, ms, ...rest) => { const timer = start(action, ms, ...rest); running.add(timer); return timer; };
  globalThis.clearInterval = timer => { running.delete(timer); stop(timer); };
  globalThis.setTimeout = (action, ms, ...rest) => { const timer = once((...given) => { running.delete(timer); action(...given); }, ms, ...rest); running.add(timer); return timer; };
  globalThis.clearTimeout = timer => { running.delete(timer); cancel(timer); };
  return { running, wait: ms => new Promise(done => once(done, ms)), restore: () => Object.assign(globalThis, { setInterval: start, clearInterval: stop, setTimeout: once, clearTimeout: cancel }) };
}
export async function withTimers(action) { const timers = watchTimers(); try { return await action(timers); } finally { timers.restore(); } }
