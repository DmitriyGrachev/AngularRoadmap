export async function loadDashboard(sources) {
  const warnings = [];
  const [user, issues, news] = await Promise.all([
    sources.user(),
    sources.issues(),
    sources.news().catch(() => { warnings.push('news'); return []; }),
  ]);
  return { user, issues, news, warnings };
}

export async function closeAll(ids, close) {
  const done = [], failed = [];
  for (const id of ids) {
    try {
      await close(id);
      done.push(id);
    } catch (error) {
      failed.push({ id, message: error.message });
    }
  }
  return { done, failed };
}

export function createSearch({ search, show, delay = 300 }) {
  let timer, controller;

  function cancel() {
    clearTimeout(timer);
    controller?.abort();
  }

  async function run(text) {
    const current = controller = new AbortController();
    show({ kind: 'loading' });
    try {
      const items = await search(text, { signal: current.signal });
      // Поиск мог не поддержать отмену и всё-таки ответить: такой ответ уже никому не нужен.
      if (!current.signal.aborted) show({ kind: 'ready', items });
    } catch (error) {
      if (!current.signal.aborted) show({ kind: 'error', message: error.message });
    }
  }

  return {
    input(text) {
      cancel();
      timer = setTimeout(() => run(text), delay);
    },
    stop: cancel,
  };
}
