/** Состояния до, сейчас и после. */
export interface History<T> {
  readonly past: readonly T[];
  readonly present: T;
  readonly future: readonly T[];
}

/** Больше шагов назад не помним. */
export const DEPTH = 20;

export const start = <T>(present: T): History<T> => ({ past: [], present, future: [] });

// TODO: change должна запоминать прежнее состояние
export const change = <T>(history: History<T>, next: T): History<T> => ({ ...history, present: next });

export function undo<T>(history: History<T>): History<T> {
  // TODO
  return history;
}

export function redo<T>(history: History<T>): History<T> {
  // TODO
  return history;
}
