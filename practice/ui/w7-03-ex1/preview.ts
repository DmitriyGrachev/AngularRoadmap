// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w7-03
import { Component, signal } from '@angular/core';
import { ClickOutside } from './click-outside';
import { ConfirmClick } from './confirm-click';
import { DirectivesExample } from './example';
import { HasRole } from './has-role';
import { currentRole } from './session';

@Component({
  selector: 'lesson-preview',
  imports: [ClickOutside, ConfirmClick, DirectivesExample, HasRole],
  template: `
    <section class="preview"><p class="label">Разобранный пример</p><directives-example /></section>
    <section class="preview">
      <p class="label">Ваши директивы</p>
      <p>
        Роль:
        <button type="button" (click)="role.set('USER')">сотрудник</button>
        <button type="button" (click)="role.set('ADMIN')">администратор</button>
      </p>
      <p>
        <button type="button" confirmClick="Закрыть заявку?" (confirmed)="log.set('заявка закрыта')">Закрыть</button>
        <button type="button" *hasRole="'ADMIN'; else denied" confirmClick (confirmed)="log.set('заявка удалена')">Удалить</button>
      </p>
      <ng-template #denied><em>Удаляет только администратор</em></ng-template>
      <div class="menu-box" (clickOutside)="opened.set(false)">
        <button type="button" [attr.aria-expanded]="opened()" (click)="opened.set(!opened())">Меню</button>
        @if (opened()) {
          <p>Щёлкните внутри, затем снаружи.</p>
        }
      </div>
      <p class="preview-log">{{ log() }}</p>
    </section>
  `,
})
export class Preview {
  readonly role = currentRole;
  readonly opened = signal(false);
  readonly log = signal('');
}
