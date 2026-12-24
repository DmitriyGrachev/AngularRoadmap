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

// TODO: такая модель разрешает «загружается, но уже с ошибкой и списком». Опишите четыре варианта из README.
export interface ListState {
  loading: boolean;
  error?: string;
  issues?: Issue[];
}

export type ListEvent =
  | { type: 'load' }
  | { type: 'loaded'; issues: readonly Issue[] }
  | { type: 'failed'; message: string }
  | { type: 'reset' };

/** Заголовок над списком. Новый вариант состояния не должен остаться без текста. */
export function headline(state: ListState): string {
  // TODO
  if (state.loading) return 'Загружаем…';
  if (state.error) return state.error;
  return `Найдено: ${state.issues?.length}`;
}

/** Следующее состояние. Ответ, которого никто не ждёт, ничего не меняет. */
export function reduce(state: ListState, event: ListEvent): ListState {
  // TODO
  return state;
}

// TODO: подпись и следующий статус для каждого Status. Компилятор должен требовать полную таблицу.
export const STATUS_INFO = {
  OPEN: { label: 'Открыта', next: 'IN_PROGRESS' },
};

/** Заявка со следующим статусом: новый объект. */
export function advance(issue: Issue): Issue {
  // TODO: возьмите следующий статус из STATUS_INFO.
  return issue;
}

/** Имена исполнителей без повторов, по алфавиту. */
export function assigneeNames(issues: readonly Issue[]): string[] {
  // TODO: filter(Boolean) убирает null, но компилятор этого не понимает.
  const people = issues.map(issue => issue.assignee).filter(Boolean);
  return people.map(person => person.name);
}

/** Значение для ячейки таблицы: число, текст, дата как 2026-12-31, а для null, undefined и пустого текста — «—». */
export function formatValue(value: string | number | Date | null | undefined): string {
  // TODO: ноль — это значение, а сейчас он превращается в прочерк.
  if (!value) return '—';
  return String(value);
}
