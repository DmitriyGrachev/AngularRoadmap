export type Status = 'OPEN' | 'IN_PROGRESS' | 'DONE';
export type Priority = 'LOW' | 'MEDIUM' | 'HIGH';

/** Заявка в том виде, в каком её отдаёт сервер. Не меняйте эту модель. */
export interface Issue {
  id: string;
  title: string;
  description: string;
  status: Status;
  priority: Priority;
  createdAt: string;
}

// TODO: поля переписаны вручную и уже разошлись с Issue. Выведите оба типа из Issue.
/** Что отправляют при создании: тема, описание, срочность. */
export interface NewIssue {
  title: string;
  description: string;
  priority: string;
}

/** Что можно изменить: тема, статус, срочность — любая часть. */
export interface IssuePatch {
  title?: string;
  status?: string;
}

/** Заявка с изменениями. Поле со значением undefined в patch ничего не меняет. */
export function applyPatch(issue: Issue, patch: IssuePatch): Issue {
  // TODO
  return issue;
}

// Дальше замените unknown и конкретные типы параметрами типа.

/** Значения одного поля: pluck(issues, 'title') → string[]. */
export function pluck(items: readonly unknown[], key: string): unknown[] {
  // TODO
  return [];
}

/** Группы по ключу: groupBy(issues, issue => issue.status) → Map<Status, Issue[]>. */
export function groupBy(items: readonly unknown[], keyOf: (item: unknown) => string): Map<string, unknown[]> {
  // TODO
  return new Map();
}

/** Новый список, где элемент с тем же id заменён. Подходит для любых объектов с id. */
export function replaceById(items: readonly Issue[], next: Issue): Issue[] {
  // TODO: сейчас функция принимает только заявки.
  return items.map(item => item.id === next.id ? next : item);
}

/** Хранилище одного значения любого типа. */
export interface Store {
  get(): unknown;
  set(value: unknown): void;
  update(change: (value: unknown) => unknown): void;
  /** Вызывает listener при каждом изменении. Возвращает функцию отписки. */
  subscribe(listener: (value: unknown) => void): () => void;
}

export function createStore(initial: unknown): Store {
  // TODO
  throw new Error('Хранилище ещё не написано');
}
