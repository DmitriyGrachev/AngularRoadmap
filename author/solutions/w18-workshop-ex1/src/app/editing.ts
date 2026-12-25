import type { LiveState } from './load-state';

/** Форма открывается один раз. Дальше сервер только сообщает, каким стало то, что правят. */
export interface Editing<T> {
  readonly state: LiveState<T | null>;
  /** Последнее, что известно о сервере. null — новостей не было. */
  readonly latest: T | null;
}

export const OPENING = { state: { kind: 'loading' }, latest: null } as const;

export function advance<T>({ state, latest }: Editing<T>, next: LiveState<T | null>): Editing<T> {
  if (state.kind !== 'ready') return { state: next, latest: null };
  return { state, latest: ('value' in next ? next.value : null) ?? latest };
}
