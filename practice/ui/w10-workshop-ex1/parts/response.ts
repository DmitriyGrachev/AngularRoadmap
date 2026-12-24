// Готовый файл: две тонкости ответа с файлом. Разобраны в уроке.
import { HttpErrorResponse } from '@angular/common/http';
import { from, type Observable, switchMap, throwError } from 'rxjs';

/** Имя из заголовка Content-Disposition: attachment; filename*=UTF-8''%D0%97…csv */
export function nameFrom(header: string | null): string | null {
  const encoded = header?.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  if (encoded) return decodeURIComponent(encoded);
  return header?.match(/filename="?([^";]+)"?/i)?.[1] ?? null;
}

/** Просили Blob — получили Blob, даже если это JSON с ошибкой. Возвращает ту же ошибку с обычным телом. */
export function withReadableBody(error: unknown): Observable<never> {
  if (!(error instanceof HttpErrorResponse && error.error instanceof Blob)) return throwError(() => error);
  const { headers, status, statusText, url } = error;
  return from(error.error.text()).pipe(switchMap(text => throwError(() =>
    new HttpErrorResponse({ error: parsed(text), headers, status, statusText, url: url ?? undefined }))));
}

function parsed(text: string): unknown {
  try { return JSON.parse(text); } catch { return text; }
}
