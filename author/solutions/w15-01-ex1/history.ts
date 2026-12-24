/** Состояния до, сейчас и после. Старые значения никто не меняет, поэтому хранить их просто. */
export interface History<T> {
  readonly past: readonly T[];
  readonly present: T;
  readonly future: readonly T[];
}

/** Больше шагов назад не помним. */
export const DEPTH = 20;

export const start = <T>(present: T): History<T> => ({ past: [], present, future: [] });

/** Новое действие отменяет всё, что можно было вернуть. */
export const change = <T>(history: History<T>, next: T): History<T> =>
  next === history.present ? history : { past: [...history.past, history.present].slice(-DEPTH), present: next, future: [] };

export function undo<T>(history: History<T>): History<T> {
  const { past, present, future } = history;
  return past.length ? { past: past.slice(0, -1), present: past[past.length - 1], future: [present, ...future] } : history;
}

export function redo<T>(history: History<T>): History<T> {
  const { past, present, future } = history;
  return future.length ? { past: [...past, present], present: future[0], future: future.slice(1) } : history;
}
