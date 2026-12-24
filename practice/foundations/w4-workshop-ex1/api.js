// Готовый файл: клиент заявок из урока w4-02 с одной добавкой для ручной проверки.
// Откройте страницу с ?scenario=slow, error или empty — сервер изобразит этот случай.
const scenario = new URLSearchParams(location.search).get('scenario');

export class ApiError extends Error {
  constructor(message, status, fieldErrors = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

export function createIssueApi(request = (url, options) => fetch(url, options)) {
  async function send(path, options) {
    let response;
    try {
      response = await request(path, options);
    } catch (error) {
      if (error.name === 'AbortError') throw error;
      throw new ApiError('Нет связи с сервером', 0);
    }
    if (response.ok) return response.json();
    // Прокси или упавший сервер отвечают страницей, а не JSON: тогда остаётся только статус.
    const body = await response.json().catch(() => ({}));
    throw new ApiError(body.message ?? `Сервер ответил ${response.status}`, response.status, body.fieldErrors);
  }

  const json = (method, body) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const path = id => `/api/issues/${encodeURIComponent(id)}`;

  return {
    list({ status, q, page = 0, size = 10 } = {}, { signal } = {}) {
      const params = new URLSearchParams({ page, size });
      if (status) params.set('status', status);
      if (q?.trim()) params.set('q', q.trim());
      if (scenario) params.set('scenario', scenario);
      return send(`/api/issues?${params}`, { signal });
    },

    get(id, { signal } = {}) {
      return send(path(id), { signal });
    },

    create(draft) {
      return send('/api/issues', json('POST', draft));
    },

    change(id, patch) {
      return send(path(id), json('PATCH', patch));
    },
  };
}
