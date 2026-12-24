import { Component, inject } from '@angular/core';
import { Store } from '@ngrx/store';
import { NoticesActions } from './notices.actions';
import { noticesFeature } from './notices.feature';

@Component({
  selector: 'notices-page',
  template: `
    <h2>Уведомления, новых: <span class="unread">{{ unread().length }}</span></h2>
    <button type="button" class="read-all" [disabled]="!unread().length" (click)="readAll()">Прочитать всё</button>
    <label><input type="checkbox" #box class="only-unread" [checked]="filter() === 'unread'" (change)="show(box.checked)" /> Только новые</label>
    <p class="message" role="status">{{ message() }}</p>
    @switch (kind()) {
      @case ('loading') { <p class="loading">Загружаем…</p> }
      @case ('failed') { <button type="button" class="retry" (click)="retry()">Повторить</button> }
      @default {
        <ul class="notices">
          @for (notice of visible(); track notice.id) {
            <li [class.new]="!notice.read">
              <span>{{ notice.text }}</span>
              @if (!notice.read) { <button type="button" class="read" (click)="read(notice.id)">Прочитано</button> }
            </li>
          } @empty { <li class="empty">Пусто</li> }
        </ul>
      }
    }
  `,
  styles: '.notices { padding: 0; list-style: none; } li { display: flex; gap: 12px; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid #e3e9eb; } .new { font-weight: 600; } .message { min-height: 1.5em; margin: 0; color: #9f2d20; }',
})
export class NoticesPage {
  private readonly store = inject(Store);
  protected readonly kind = this.store.selectSignal(noticesFeature.selectKind);
  protected readonly message = this.store.selectSignal(noticesFeature.selectMessage);
  protected readonly filter = this.store.selectSignal(noticesFeature.selectFilter);
  protected readonly visible = this.store.selectSignal(noticesFeature.selectVisible);
  protected readonly unread = this.store.selectSignal(noticesFeature.selectUnreadIds);

  constructor() {
    this.store.dispatch(NoticesActions.pageOpened());
  }

  protected retry(): void { this.store.dispatch(NoticesActions.retryClicked()); }
  protected read(id: string): void { this.store.dispatch(NoticesActions.noticeRead({ id })); }
  protected readAll(): void { this.store.dispatch(NoticesActions.allRead({ ids: this.unread() })); }
  protected show(unread: boolean): void { this.store.dispatch(NoticesActions.filterChanged({ filter: unread ? 'unread' : 'all' })); }
}
