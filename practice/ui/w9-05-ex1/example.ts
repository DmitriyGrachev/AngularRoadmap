import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { map, switchMap } from 'rxjs';

/** Одна заявка на экране, номер берётся из адреса: /example?number=7. */
@Component({
  selector: 'slide-example',
  template: `<p class="slide">{{ position() }}: {{ title() ?? '…' }}</p>`,
})
export class SlideExample {
  /** Из адреса, значит, строка. Там может быть что угодно. */
  readonly number = input<string>();
  private readonly http = inject(HttpClient);

  protected readonly position = computed(() => { const value = Number(this.number()); return Number.isInteger(value) && value > 0 ? value : 1; });
  protected readonly title = toSignal(
    toObservable(this.position).pipe(
      switchMap(position => this.http.get<{ items: { title: string }[] }>('/api/issues', { params: { page: position - 1, size: 1 } })),
      map(page => page.items[0]?.title ?? 'такой заявки нет'),
    ),
  );
}
