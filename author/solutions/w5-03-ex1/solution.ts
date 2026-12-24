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

export type NewIssue = Pick<Issue, 'title' | 'description' | 'priority'>;
export type IssuePatch = Partial<Pick<Issue, 'title' | 'status' | 'priority'>>;

export function applyPatch(issue: Issue, patch: IssuePatch): Issue {
  return {
    ...issue,
    title: patch.title ?? issue.title,
    status: patch.status ?? issue.status,
    priority: patch.priority ?? issue.priority,
  };
}

export function pluck<T, K extends keyof T>(items: readonly T[], key: K): T[K][] {
  return items.map(item => item[key]);
}

export function groupBy<T, K>(items: readonly T[], keyOf: (item: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const item of items) {
    const key = keyOf(item), group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}

export function replaceById<T extends { id: string }>(items: readonly T[], next: T): T[] {
  return items.map(item => item.id === next.id ? next : item);
}

export interface Store<T> {
  get(): T;
  set(value: T): void;
  update(change: (value: T) => T): void;
  subscribe(listener: (value: T) => void): () => void;
}

export function createStore<T>(initial: T): Store<T> {
  let current = initial;
  const listeners = new Set<(value: T) => void>();

  function set(value: T) {
    current = value;
    for (const listener of [...listeners]) listener(value);
  }

  return {
    get: () => current,
    set,
    update: change => set(change(current)),
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}
