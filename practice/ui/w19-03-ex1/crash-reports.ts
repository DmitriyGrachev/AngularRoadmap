import { type ErrorHandler, Injectable } from '@angular/core';

/** Что уходит на сервер. О человеке здесь нет ничего. */
export interface Crash {
  readonly message: string;
  readonly stack: string;
  /** Страница, без строки запроса: в ней бывает то, что человек искал. */
  readonly where: string;
  readonly release: string | null;
}

@Injectable()
export class CrashReports implements ErrorHandler {
  handleError(error: unknown): void {
    console.error(error);
    // TODO: отправить отчёт
  }
}
