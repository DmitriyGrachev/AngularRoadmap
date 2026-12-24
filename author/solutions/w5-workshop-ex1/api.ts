import type { Issue, IssuePatch, IssueQuery, NewIssue, Page } from './model.ts';
import { parseIssue, parseMessage, parsePage } from './parser.ts';

export type Fetch = (url: string, options?: RequestInit) => Promise<Response>;

export interface IssueApi {
  list(query: IssueQuery, signal?: AbortSignal): Promise<Page<Issue>>;
  create(draft: NewIssue): Promise<Issue>;
  change(id: string, patch: IssuePatch): Promise<Issue>;
}

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function createIssueApi(request: Fetch): IssueApi {
  async function send(url: string, options?: RequestInit): Promise<unknown> {
    let response: Response;
    try {
      response = await request(url, options);
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') throw error;
      throw new ApiError('Нет связи с сервером', 0);
    }
    if (response.ok) return response.json();
    const body: unknown = await response.json().catch(() => undefined);
    throw new ApiError(parseMessage(body) ?? `Сервер ответил ${response.status}`, response.status);
  }

  const json = (method: string, body: NewIssue | IssuePatch): RequestInit =>
    ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

  return {
    async list({ status, q, page = 0 }, signal) {
      const params = new URLSearchParams({ page: String(page), size: '10' });
      if (status) params.set('status', status);
      if (q) params.set('q', q);
      return parsePage(await send(`/api/issues?${params}`, { signal }), parseIssue);
    },
    async create(draft) {
      return parseIssue(await send('/api/issues', json('POST', draft)));
    },
    async change(id, patch) {
      return parseIssue(await send(`/api/issues/${encodeURIComponent(id)}`, json('PATCH', patch)));
    },
  };
}
