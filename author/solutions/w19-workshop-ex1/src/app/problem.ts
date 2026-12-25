import { HttpErrorResponse } from '@angular/common/http';

const AGREED = ['invalid', 'not-found', 'conflict', 'unauthorized', 'forbidden', 'csrf'] as const;
const OURS = 'urn:tracker:';
/** Отказы, о которых договорились с сервером, и два случая, о которых договориться нельзя. */
export type ProblemKind = (typeof AGREED)[number] | 'offline' | 'unclear';

export interface Problem {
  readonly kind: ProblemKind;
  /** Статус самого ответа. 0 — ответа нет. */
  readonly status: number;
  /** Это можно показать человеку. */
  readonly text: string;
  readonly fields: Readonly<Record<string, readonly string[]>>;
  /** Номер, по которому случай найдут в журнале сервера. */
  readonly requestId: string | null;
  /** Для conflict: то, что записано на сервере сейчас. Пришло извне, поэтому unknown. */
  readonly current: unknown;
}

/** Разбирает неудачу один раз. Дальше приложение видит только Problem. */
export function problemOf(error: unknown): Problem {
  const nothing = { status: 0, fields: {}, requestId: null, current: null };
  if (!(error instanceof HttpErrorResponse)) return { ...nothing, kind: 'unclear', text: 'Непредвиденная ошибка. Обновите страницу.' };
  if (error.status === 0) return { ...nothing, kind: 'offline', text: 'Нет связи с сервером.' };

  const { status } = error, body = recordOf(error.error), { type, detail } = body;
  // Чужому detail не верим: там бывают имена классов, SQL и английский.
  const ours = typeof type === 'string' && type.startsWith(OURS), requestId = error.headers.get('X-Request-Id');
  return {
    kind: AGREED.find(name => type === OURS + name) ?? 'unclear',
    status,
    text: ours && typeof detail === 'string' && detail !== '' ? detail : textFor(status) + codeNote(requestId),
    fields: ours ? fieldsOf(body['errors']) : {},
    requestId,
    current: ours ? body['current'] ?? null : null,
  };
}

/** Добавка к объяснению, когда объяснить толком не вышло: по этому коду случай найдут в журнале сервера. */
export function codeNote(requestId: string | null): string {
  return requestId ? ` Код обращения: ${requestId}.` : '';
}

function textFor(status: number): string {
  if (status >= 502 && status <= 504) return 'Сервер сейчас не отвечает. Попробуйте ещё раз позже.';
  if (status >= 500) return 'На сервере произошла ошибка. Попробуйте ещё раз.';
  return `Сервер не принял запрос (${status}). Обновите страницу.`;
}

/** Тело приходит извне: вместо объекта там бывает HTML, пустота или массив. */
function recordOf(value: unknown): Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null ? value as Record<string, unknown> : {};
}

function fieldsOf(errors: unknown): Record<string, string[]> {
  const fields: Record<string, string[]> = {};
  for (const item of Array.isArray(errors) ? errors : []) {
    const { field, message } = recordOf(item);
    if (typeof field === 'string' && typeof message === 'string') (fields[field] ??= []).push(message);
  }
  return fields;
}
