/**
 * Загружает сводку. Каждое поле sources — функция, которая возвращает Promise.
 * user и issues обязательны, без news страница обходится.
 */
export async function loadDashboard(sources) {
  // TODO: запросы не зависят друг от друга, но сейчас идут по очереди, а отказ новостей роняет всё.
  const user = await sources.user();
  const issues = await sources.issues();
  const news = await sources.news();
  return { user, issues, news, warnings: [] };
}

/** Закрывает заявки по одной и сообщает итог по каждой: { done: [id], failed: [{ id, message }] }. */
export async function closeAll(ids, close) {
  const done = [], failed = [];
  // TODO: функция возвращает пустой итог раньше, чем запросы закончатся.
  ids.forEach(async id => {
    await close(id);
    done.push(id);
  });
  return { done, failed };
}

/**
 * Поиск с паузой. search(text, { signal }) возвращает Promise,
 * show получает { kind: 'loading' }, { kind: 'ready', items } или { kind: 'error', message }.
 */
export function createSearch({ search, show, delay = 300 }) {
  return {
    /** Вызывается на каждое изменение текста. */
    async input(text) {
      // TODO: пауза, отмена прежнего запроса, устаревший ответ, ошибка.
      show({ kind: 'ready', items: await search(text, {}) });
    },
    /** Пользователь ушёл со страницы: ни запросов, ни показов больше нет. */
    stop() {
      // TODO
    },
  };
}
