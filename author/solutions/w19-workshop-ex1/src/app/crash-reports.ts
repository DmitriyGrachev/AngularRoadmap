import { HttpErrorResponse } from '@angular/common/http';
import { DOCUMENT, type ErrorHandler, inject, Injectable } from '@angular/core';
import { releaseOf } from './new-release';

/** Что уходит на сервер. О человеке здесь нет ничего. */
export interface Crash {
  readonly message: string;
  readonly stack: string;
  /** Страница, без строки запроса: в ней бывает то, что человек искал. */
  readonly where: string;
  readonly release: string | null;
}

const MOST = 10;

@Injectable()
export class CrashReports implements ErrorHandler {
  private readonly document = inject(DOCUMENT);
  private readonly release = releaseOf(this.document.documentElement.outerHTML);
  private readonly sent = new Set<string>();

  handleError(error: unknown): void {
    console.error(error);
    const described = describe(error);
    // Одинаковые сбои ничего нового не расскажут, а сервер завалят.
    if (!described || this.sent.has(described.message) || this.sent.size >= MOST) return;
    this.sent.add(described.message);
    const crash: Crash = { ...described, where: this.document.location.pathname, release: this.release };
    try {
      // sendBeacon уходит, даже если вкладку закрывают, и ответа не ждёт.
      navigator.sendBeacon('/api/crashes', new Blob([JSON.stringify(crash)], { type: 'application/json' }));
    } catch (refused) {
      // Отчёт о сбое отчёта — бесконечный круг.
      console.warn('Отчёт о сбое не отправлен', refused);
    }
  }
}

function describe(error: unknown): Pick<Crash, 'message' | 'stack'> | null {
  if (error instanceof HttpErrorResponse) {
    // Обрыв связи и конец сессии — не сбои страницы.
    if (error.status === 0 || error.status === 401) return null;
    return { message: clean(`Необработанный отказ ${error.status}: ${error.url}, код обращения ${error.headers.get('X-Request-Id') ?? 'неизвестен'}`, 300), stack: '' };
  }
  if (error instanceof Error) return { message: clean(`${error.name}: ${error.message}`, 300), stack: clean(error.stack ?? '', 4000) };
  return { message: clean(`Брошено не исключение: ${String(error)}`, 300), stack: '' };
}

/** Строку запроса вырезаем из каждого адреса. */
function clean(text: string, limit: number): string {
  return text.replace(/\?[^\s:,)]*/g, '').slice(0, limit);
}
