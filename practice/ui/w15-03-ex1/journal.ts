// Готовый файл: журнал событий store, как на вкладке Redux DevTools.
import { JsonPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Actions } from '@ngrx/effects';
import type { Action } from '@ngrx/store';

@Component({
  selector: 'action-journal',
  imports: [JsonPipe],
  template: `<h2>События</h2><ol reversed>@for (action of actions(); track action) { <li><code>{{ action | json }}</code></li> }</ol>`,
  styles: 'ol { max-height: 420px; overflow: auto; padding-left: 28px; } code { white-space: pre-wrap; }',
})
export class ActionJournal {
  protected readonly actions = signal<readonly Action[]>([]);
  constructor() {
    inject(Actions).pipe(takeUntilDestroyed()).subscribe(action => this.actions.update(all => [{ ...action }, ...all].slice(0, 30)));
  }
}
