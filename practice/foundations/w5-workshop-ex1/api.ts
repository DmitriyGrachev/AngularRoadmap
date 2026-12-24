// Шаг 3. Запросы. Основа — ваше решение w4-02-ex1, теперь с типами и проверкой ответа.

export type Fetch = (url: string, options?: RequestInit) => Promise<Response>;

// TODO: ApiError, интерфейс IssueApi

export function createIssueApi(request: Fetch) {
  // TODO: list, create, change
  return {};
}
