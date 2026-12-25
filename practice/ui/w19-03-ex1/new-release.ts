import { Injectable, signal } from '@angular/core';
import type { NavigationError } from '@angular/router';

/** Версию сборка называет сама: хеш главного файла, main-SZSBPD5R.js. У ng serve хеша нет. */
export function releaseOf(html: string): string | null {
  return null; // TODO
}

@Injectable({ providedIn: 'root' })
export class NewRelease {
  /** На сервере уже новая версия, а открыта прежняя. */
  readonly newer = signal(false);
  /** Страница, которую просили, не открылась. */
  readonly trouble = signal<{ readonly url: string; readonly text: string } | null>(null);

  /** same и newer — ответ сервера, unknown — спросить не удалось. */
  async check(): Promise<'same' | 'newer' | 'unknown'> {
    return 'unknown'; // TODO
  }

  /** Маршрутизатор не смог открыть страницу. */
  async navigationFailed(error: NavigationError): Promise<void> {
    // TODO
  }

  async again(): Promise<void> {
    // TODO
  }

  update(): void {
    // TODO
  }
}
