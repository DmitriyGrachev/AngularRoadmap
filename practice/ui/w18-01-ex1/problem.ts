/** Отказы, о которых договорились с сервером, и два случая, о которых договориться нельзя. */
export type ProblemKind = 'invalid' | 'not-found' | 'conflict' | 'unauthorized' | 'forbidden' | 'csrf' | 'offline' | 'unclear';

export interface Problem {
  readonly kind: ProblemKind;
  /** Статус самого ответа. 0 — ответа нет. */
  readonly status: number;
  /** Это можно показать человеку. */
  readonly text: string;
  readonly fields: Readonly<Record<string, readonly string[]>>;
  /** Номер, по которому случай найдут в журнале сервера. */
  readonly requestId: string | null;
}

/** Разбирает неудачу один раз. Дальше приложение видит только Problem. */
export function problemOf(error: unknown): Problem {
  // TODO
  return { kind: 'unclear', status: 0, text: '', fields: {}, requestId: null };
}

/** true — сервер мог выполнить запись, хотя мы видим ошибку. */
export function outcomeUnknown(problem: Problem): boolean {
  // TODO
  return false;
}
