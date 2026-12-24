export type Status = 'OPEN' | 'IN_PROGRESS' | 'DONE';

export interface Person {
  id: string;
  name: string;
}

export interface Issue {
  id: string;
  title: string;
  status: Status;
  assignee: Person | null;
}

export type ListState =
  | { kind: 'idle' }
  | { kind: 'loading'; attempt: number }
  | { kind: 'ready'; issues: readonly Issue[] }
  | { kind: 'failed'; message: string; attempt: number };

export type ListEvent =
  | { type: 'load' }
  | { type: 'loaded'; issues: readonly Issue[] }
  | { type: 'failed'; message: string }
  | { type: 'reset' };

function unreachable(value: never): never {
  throw new Error(`Необработанный вариант: ${JSON.stringify(value)}`);
}

export function headline(state: ListState): string {
  switch (state.kind) {
    case 'idle': return 'Выберите условия';
    case 'loading': return state.attempt > 1 ? `Повторяем, попытка ${state.attempt}…` : 'Загружаем…';
    case 'ready': return state.issues.length > 0 ? `Найдено: ${state.issues.length}` : 'Ничего не найдено';
    case 'failed': return `${state.message}. Попыток: ${state.attempt}`;
    default: return unreachable(state);
  }
}

export function reduce(state: ListState, event: ListEvent): ListState {
  switch (event.type) {
    case 'load': return { kind: 'loading', attempt: state.kind === 'failed' ? state.attempt + 1 : 1 };
    case 'loaded': return state.kind === 'loading' ? { kind: 'ready', issues: event.issues } : state;
    case 'failed': return state.kind === 'loading' ? { kind: 'failed', message: event.message, attempt: state.attempt } : state;
    case 'reset': return { kind: 'idle' };
    default: return unreachable(event);
  }
}

export const STATUS_INFO = {
  OPEN: { label: 'Открыта', next: 'IN_PROGRESS' },
  IN_PROGRESS: { label: 'В работе', next: 'DONE' },
  DONE: { label: 'Закрыта', next: 'OPEN' },
} as const satisfies Record<Status, { label: string; next: Status }>;

export function advance(issue: Issue): Issue {
  return { ...issue, status: STATUS_INFO[issue.status].next };
}

export function assigneeNames(issues: readonly Issue[]): string[] {
  const people = issues.map(issue => issue.assignee).filter(person => person !== null);
  return [...new Set(people.map(person => person.name))].sort((a, b) => a.localeCompare(b, 'ru'));
}

export function formatValue(value: string | number | Date | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—';
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value);
}
