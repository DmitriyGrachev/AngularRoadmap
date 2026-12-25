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

/**
 * Time stands still until the check calls pass(ms). Works for setTimeout and setInterval of any code, RxJS included, which play() below cannot do.
 * `waiting` is the number of timers that are still running. Nothing in the action may wait for real time.
 */
export async function withClock(action) {
  const real = Object.fromEntries(['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'].map(name => [name, globalThis[name]])), realNow = Date.now, began = realNow(), timers = new Map(); let now = 0, last = 0;
  const start = repeated => (run, ms = 0, ...args) => { const wait = Math.max(Number(ms) || 0, repeated ? 1 : 0); timers.set(++last, { at: now + wait, every: repeated ? wait : 0, run: () => run(...args) }); return last; }, stop = id => { timers.delete(id); };
  const install = tools => { for (const place of [globalThis, globalThis.window]) if (place) Object.assign(place, tools); };
  install({ setTimeout: start(false), setInterval: start(true), clearTimeout: stop, clearInterval: stop }); Date.now = () => began + now; performance.now = () => now;
  const pass = ms => {
    const until = now + ms;
    for (;;) {
      const [id, timer] = [...timers].filter(([, { at }]) => at <= until).sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0] ?? [];
      if (!timer) break;
      now = timer.at; if (timer.every) timer.at += timer.every; else timers.delete(id); timer.run();
    }
    now = until;
  };
  try { return await action({ pass, now: () => now, get waiting() { return timers.size; } }); } finally { install(real); Date.now = realNow; delete performance.now; }
}

/**
 * Plays a scenario in virtual time. `request(name, ms, answer)` describes a request, an Error instead of an answer makes it fail; `at([ms, value], …)`
 * emits values at given moments. Returns what was requested and what the learner's stream emitted, both with the millisecond.
 * Date.now() and performance.now() follow the same virtual clock.
 */
export async function play(scenario, limit = 5000) {
  const [{ TestScheduler }, rx] = await Promise.all([import('rxjs/testing'), import('rxjs')]);
  const requests = [], seen = [], scheduler = new TestScheduler(() => {}), real = Date.now, began = real();
  Date.now = () => began + scheduler.now(); performance.now = () => scheduler.now();
  try { scheduler.run(({ flush }) => {
    const now = () => scheduler.now();
    const request = (name, ms, answer = name) => new rx.Observable(observer => {
      requests.push(`→ ${name} ${now()}`); let open = true;
      const work = rx.timer(ms).subscribe(() => { open = false; requests.push(`← ${name} ${now()}`); if (answer instanceof Error) observer.error(answer); else { observer.next(answer); observer.complete(); } });
      return () => { if (open) requests.push(`× ${name} ${now()}`); work.unsubscribe(); };
    });
    const at = (...moments) => rx.merge(...moments.map(([ms, value]) => (ms ? rx.timer(ms) : rx.of(0)).pipe(rx.map(() => value))));
    const subscription = scenario({ request, at, rx }).subscribe({ next: value => seen.push([now(), value]), error: error => seen.push([now(), `ошибка потока: ${error?.message ?? error}`]), complete: () => seen.push([now(), 'конец']) });
    rx.timer(limit).subscribe(() => subscription.unsubscribe());
    flush();
  }); } finally { Date.now = real; delete performance.now; }
  return { requests, seen, values: seen.map(([, value]) => value) };
}
