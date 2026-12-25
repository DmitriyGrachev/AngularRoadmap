/** Что удалось прочитать. Пусто — это тоже ответ: minutes null. */
export type Reading = { readonly ok: true; readonly minutes: number | null } | { readonly ok: false };

const MINUTES = /^(\d+)(?:\s*м(?:ин)?)?$/, CLOCK = /^(\d+):([0-5]\d)$/, HOURS = /^(\d+(?:[.,]\d+)?)\s*ч(?:\s*(\d+)\s*м(?:ин)?)?$/;

/** «90», «1:30», «1 ч 30 мин», «1,5 ч» → 90. */
export function readDuration(text: string): Reading {
  const given = text.trim().toLowerCase();
  if (given === '') return { ok: true, minutes: null };

  const [, only] = MINUTES.exec(given) ?? [];
  if (only) return { ok: true, minutes: Number(only) };
  const [, hours, minutes = '0'] = CLOCK.exec(given) ?? HOURS.exec(given) ?? [];
  if (hours) return { ok: true, minutes: Math.round(Number(hours.replace(',', '.')) * 60) + Number(minutes) };
  return { ok: false };
}

/** 90 → «1 ч 30 мин». Напечатанное readDuration прочитает обратно. */
export function formatDuration(minutes: number | null): string {
  if (minutes === null) return '';
  const hours = Math.floor(minutes / 60), rest = minutes % 60;
  return [...(hours ? [`${hours} ч`] : []), ...(rest || !hours ? [`${rest} мин`] : [])].join(' ');
}
