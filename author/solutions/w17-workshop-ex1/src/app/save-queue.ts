import { HttpErrorResponse } from '@angular/common/http';
import type { Signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { fromEvent } from 'rxjs';
import type { AutosaveOptions, SaveState } from './autosave';

/** Очередь записи глазами экрана: что с каждой заявкой и что может сделать человек. */
export interface SaveQueue {
  readonly states: Signal<ReadonlyMap<string, SaveState>>;
  retry(id: string): void;
  undo(id: string): void;
}

/** Нет связи, сервер перегружен или его перезапускают. Остальное само не пройдёт. */
const TEMPORARY = [0, 502, 503, 504];

/** Для всего, что меняют одним нажатием. */
export const ONE_CLICK: AutosaveOptions = {
  pause: 0, retries: [1000, 2000, 4000], temporary: error => error instanceof HttpErrorResponse && TEMPORARY.includes(error.status),
};

/** Номера заявок, которые ждут повтора или решения. */
export function troubled({ states }: SaveQueue): string[] {
  return [...states()].filter(([, { kind }]) => kind === 'retrying' || kind === 'failed').map(([id]) => id);
}

/** Вызывают в конструкторе сервиса. Закрывают вкладку с несохранённым — переспросить, вернулась сеть — повторить. */
export function watchOver(queue: SaveQueue & { readonly unsaved: Signal<number> }): void {
  fromEvent(window, 'beforeunload').pipe(takeUntilDestroyed()).subscribe(event => {
    if (queue.unsaved()) event.preventDefault();
  });
  fromEvent(window, 'online').pipe(takeUntilDestroyed()).subscribe(() => {
    for (const [id, { kind }] of queue.states()) if (kind === 'failed') queue.retry(id);
  });
}
