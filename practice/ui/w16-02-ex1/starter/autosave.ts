import { computed, type Signal, signal } from '@angular/core';
import type { Observable } from 'rxjs';

export type SaveState =
  /** Есть несохранённое: запрос идёт или вот-вот уйдёт. */
  | { readonly kind: 'saving' }
  /** Сервер временно не отвечает, следующая попытка будет сама. */
  | { readonly kind: 'retrying'; readonly error: unknown }
  | { readonly kind: 'saved' }
  /** Сами не справимся: нужен человек. */
  | { readonly kind: 'failed'; readonly error: unknown };

export interface AutosaveOptions {
  /** Сколько миллисекунд тишины ждать после правки. */
  readonly pause: number;
  /** Паузы перед повторами: [1000, 2000, 4000] — не больше трёх. */
  readonly retries: readonly number[];
  /** Пройдёт ли такой отказ сам. */
  readonly temporary: (error: unknown) => boolean;
}

/** Сохраняет правки сам. P — часть полей: { title: 'Новое' }. */
export class Autosave<P extends object> {
  private readonly all = signal<ReadonlyMap<string, SaveState>>(new Map());
  readonly states: Signal<ReadonlyMap<string, SaveState>> = this.all.asReadonly();
  /** Сколько записей сервер ещё не подтвердил. */
  readonly unsaved = computed(() => 0); // TODO

  /** save отправляет одну запись и завершается, как HttpClient. */
  constructor(
    private readonly save: (id: string, patch: P) => Observable<unknown>,
    private readonly options: AutosaveOptions,
  ) {
    // TODO: своя очередь у каждого id
  }

  /** Человек изменил поля. */
  change(id: string, patch: P): void {
    // TODO: сейчас каждая правка уходит сразу, и отказ никто не видит
    this.save(id, patch).subscribe();
  }

  /** Человек нажал «Повторить». */
  retry(id: string): void {
    // TODO
  }
}
