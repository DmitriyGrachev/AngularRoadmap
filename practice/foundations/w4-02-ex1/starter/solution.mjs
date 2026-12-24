/** Любой неудачный итог запроса, кроме отмены. status 0 — до сервера не дошли. */
export class ApiError extends Error {
  constructor(message, status, fieldErrors = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

/** Клиент заявок. Параметр request заменяет fetch в проверке. */
export function createIssueApi(request = (url, options) => fetch(url, options)) {
  async function send(path, options) {
    // TODO: нет связи, ответ с ошибкой, ответ не в JSON, отмена.
    const response = await request(path, options);
    return response.json();
  }

  return {
    /** Страница заявок. Пустые условия в адрес не попадают. */
    list({ status, q, page = 0, size = 10 } = {}, { signal } = {}) {
      // TODO: соберите адрес через URLSearchParams и передайте signal.
      return send(`/api/issues?status=${status}&q=${q}&page=${page}&size=${size}`);
    },

    get(id, { signal } = {}) {
      return send(`/api/issues/${id}`);
    },

    /** Создаёт заявку: { title, description, priority }. */
    create(draft) {
      // TODO: метод POST, заголовок Content-Type, тело JSON.
      return send('/api/issues');
    },

    /** Меняет часть полей: { title }, { status } или { priority }. */
    change(id, patch) {
      // TODO: метод PATCH.
      return send(`/api/issues/${id}`);
    },
  };
}
