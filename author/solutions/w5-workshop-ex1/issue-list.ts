import type { IssueApi } from './api.ts';
import type { IssueQuery, ListState, Status } from './model.ts';

const NEXT: Record<Status, Status> = { OPEN: 'IN_PROGRESS', IN_PROGRESS: 'DONE', DONE: 'OPEN' };

export class IssueList {
  #api: Pick<IssueApi, 'list' | 'change'>;
  #state: ListState = { kind: 'idle' };
  #listeners = new Set<(state: ListState) => void>();
  #controller: AbortController | undefined;

  constructor(api: Pick<IssueApi, 'list' | 'change'>) {
    this.#api = api;
  }

  get state(): ListState {
    return this.#state;
  }

  subscribe(listener: (state: ListState) => void): () => void {
    this.#listeners.add(listener);
    return () => { this.#listeners.delete(listener); };
  }

  async load(query: IssueQuery): Promise<void> {
    this.#controller?.abort();
    const { signal } = this.#controller = new AbortController();
    this.#show({ kind: 'loading' });
    try {
      const { items, total } = await this.#api.list(query, signal);
      if (!signal.aborted) this.#show({ kind: 'ready', issues: items, total });
    } catch (error) {
      if (!signal.aborted) this.#show({ kind: 'failed', message: error instanceof Error ? error.message : 'Неизвестная ошибка' });
    }
  }

  async advance(id: string): Promise<void> {
    if (this.#state.kind !== 'ready') return;
    const issue = this.#state.issues.find(item => item.id === id);
    if (!issue) return;
    const changed = await this.#api.change(id, { status: NEXT[issue.status] });
    // Пока шёл запрос, список могли загрузить заново: меняем то, что на экране сейчас.
    if (this.#state.kind === 'ready') this.#show({ ...this.#state, issues: this.#state.issues.map(item => item.id === id ? changed : item) });
  }

  #show(state: ListState): void {
    this.#state = state;
    for (const listener of [...this.#listeners]) listener(state);
  }
}
