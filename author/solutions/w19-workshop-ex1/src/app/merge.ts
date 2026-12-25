/** Что вышло из двух правок одного и того же. */
export interface Merged<T> {
  /** Всё, что удалось соединить. В спорных полях остаётся моё. */
  readonly value: T;
  /** Эти поля изменил только коллега. */
  readonly arrived: readonly (keyof T)[];
  /** Эти изменили оба, и по-разному. Решать человеку. */
  readonly disputed: readonly (keyof T)[];
}

/** base — то, с чего начали оба. Без него не понять, кто что менял. */
export function merge<T extends object>(base: T, mine: T, theirs: T): Merged<T> {
  const value = { ...mine }, arrived: (keyof T)[] = [], disputed: (keyof T)[] = [];
  for (const field of Object.keys(base) as (keyof T)[]) {
    if (theirs[field] === base[field] || theirs[field] === mine[field]) continue;
    if (mine[field] !== base[field]) { disputed.push(field); continue; }
    value[field] = theirs[field];
    arrived.push(field);
  }
  return { value, arrived, disputed };
}
