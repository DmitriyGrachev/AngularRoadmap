// Готовый файл: стена дежурного. Данные и связь — из вашего LiveWall.
import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { LiveWall } from './live-wall';

const STATUSES: Readonly<Record<string, string>> = { OPEN: 'Открыта', IN_PROGRESS: 'В работе', DONE: 'Закрыта' };

@Component({
  selector: 'issue-wall',
  imports: [DatePipe],
  providers: [LiveWall],
  template: `
    <p class="connection" role="status" [class.bad]="live.connection() === 'lost'">
      @switch (live.connection()) {
        @case ('connecting') { Соединяемся… }
        @case ('online') { Экран обновляется сам }
        @case ('lost') { Связь потеряна, пробуем соединиться }
      }
    </p>
    @let state = live.state();
    @if (state.wall; as wall) {
      <ul class="totals">@for (status of statuses; track status[0]) { <li><b>{{ wall.totals[status[0]] }}</b> {{ status[1] }}</li> }</ul>
      <ul class="latest">@for (issue of wall.latest; track issue.id) { <li>{{ issue.title }} <small>{{ names[issue.status] }}</small></li> }</ul>
      <p class="at" [class.bad]="state.error">{{ state.error ? 'Обновить не вышло. Данные на' : 'Данные на' }} {{ wall.at | date: 'HH:mm:ss' }}</p>
    } @else {
      <p class="empty" [class.bad]="state.error">{{ state.error ? 'Данные не загрузились' : 'Загружаем…' }}</p>
    }
  `,
  styles: `
    .connection { font-weight: 600; }
    .bad { color: #9c2f1f; }
    ul { list-style: none; margin: 0 0 16px; padding: 0; }
    .totals { display: flex; flex-wrap: wrap; gap: 24px; }
    .totals b { font-size: 1.8rem; }
    .latest li { padding: 6px 0; border-top: 1px solid #dde5e8; }
    small, .at { color: #526975; }
    .at.bad { color: #9c2f1f; }
  `,
})
export class Wall {
  protected readonly live = inject(LiveWall);
  protected readonly names = STATUSES;
  protected readonly statuses = Object.entries(STATUSES);
}
