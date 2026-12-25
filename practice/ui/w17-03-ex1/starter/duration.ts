/** Что удалось прочитать. Пусто — это тоже ответ: minutes null. */
export type Reading = { readonly ok: true; readonly minutes: number | null } | { readonly ok: false };

/** «90», «1:30», «1 ч 30 мин», «1,5 ч» → 90. */
export function readDuration(text: string): Reading {
  return { ok: false }; // TODO
}

/** 90 → «1 ч 30 мин». Напечатанное readDuration прочитает обратно. */
export function formatDuration(minutes: number | null): string {
  return ''; // TODO
}
