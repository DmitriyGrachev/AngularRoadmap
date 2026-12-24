// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w15-03
import { type ApplicationConfig, Component, inject } from '@angular/core';
import { provideStore, Store } from '@ngrx/store';
import { ActionJournal } from './journal';
import { NoticesActions } from './notices.actions';
import { NoticesApi } from './notices.api';
import { NoticesPage } from './notices-page';
import { noticesProviders } from './notices.providers';

export const config: ApplicationConfig = { providers: [provideStore(), ...noticesProviders] };

@Component({
  selector: 'lesson-preview',
  imports: [ActionJournal, NoticesPage],
  template: `
    <section class="preview">
      <p class="label">Управление сервером</p>
      <label><input type="checkbox" #box [checked]="api.failing()" (change)="api.failing.set(box.checked)" /> Отказывать на каждый запрос</label>
      <button type="button" (click)="arrive()">Пришло новое</button>
      <button type="button" (click)="store.dispatch(actions.pageOpened())">Открыть страницу заново</button>
    </section>
    <div class="two">
      <section class="preview"><notices-page /></section>
      <section class="preview"><action-journal /></section>
    </div>
  `,
  styles: '.two { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr)); gap: 24px; } button { margin-left: 12px; }',
})
export class Preview {
  protected readonly api = inject(NoticesApi);
  protected readonly store = inject(Store);
  protected readonly actions = NoticesActions;
  protected arrive(): void { this.store.dispatch(NoticesActions.noticeArrived({ notice: this.api.arrive() })); }
}
