import { DOCUMENT, inject, Injectable, signal } from '@angular/core';
import { type NavigationError, Router } from '@angular/router';

/** Версию сборка называет сама: хеш главного файла, main-SZSBPD5R.js. У ng serve хеша нет. */
export function releaseOf(html: string): string | null {
  return /\bmain-([A-Z0-9]{8})\.js/.exec(html)?.[1] ?? null;
}

const MINUTE = 60_000;
/** Живёт, пока открыта вкладка, и переживает перезагрузку. */
const REOPENED = 'reopened-for';

@Injectable({ providedIn: 'root' })
export class NewRelease {
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  readonly mine = releaseOf(this.document.documentElement.outerHTML);
  private asked = -Infinity;

  /** На сервере уже новая версия, а открыта прежняя. */
  readonly newer = signal(false);
  /** Страница, которую просили, не открылась. */
  readonly trouble = signal<{ readonly url: string; readonly text: string } | null>(null);

  constructor() {
    // Вкладка живёт неделями. Спрашиваем, когда к ней вернулись, а не по таймеру в пустоту.
    this.document.addEventListener('visibilitychange', () => {
      if (this.document.visibilityState !== 'visible' || Date.now() - this.asked < MINUTE) return;
      void this.check();
    });
  }

  /** same и newer — ответ сервера, unknown — спросить не удалось. */
  async check(): Promise<'same' | 'newer' | 'unknown'> {
    this.asked = Date.now();
    try {
      const answer = await fetch('/', { cache: 'no-store' });
      const theirs = answer.ok ? releaseOf(await answer.text()) : null;
      if (!theirs || !this.mine) return 'unknown';
      this.newer.set(theirs !== this.mine);
      return theirs === this.mine ? 'same' : 'newer';
    } catch {
      return 'unknown';
    }
  }

  /** Текст ошибки у каждого браузера свой. Поэтому причину не угадываем, а спрашиваем сервер. */
  async navigationFailed({ url }: NavigationError): Promise<void> {
    const state = await this.check();
    if (state === 'newer' && sessionStorage.getItem(REOPENED) !== `${this.mine} ${url}`) {
      // Бывает, что прежний index.html застрял в чьём-то кеше: откроется та же версия, и круг был бы бесконечным. Поэтому один раз.
      sessionStorage.setItem(REOPENED, `${this.mine} ${url}`);
      this.document.location.assign(url);
      return;
    }
    this.trouble.set({ url, text: state === 'unknown' ? 'Страница не открылась: нет связи с сервером.' : 'Страница не открылась. Мы уже знаем об этом.' });
  }

  async again(): Promise<void> {
    const url = this.trouble()?.url;
    this.trouble.set(null);
    if (url) await this.router.navigateByUrl(url);
  }

  update(): void {
    this.document.location.reload();
  }
}
