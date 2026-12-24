// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w8-02
import { type ApplicationConfig, Component, inject } from '@angular/core';
import { AuditLog } from './audit-log';
import { AuditPanel } from './audit-panel';
import { ProvidersExample } from './example';
import { provideAudit } from './tokens';

// Настройки приложения: журнал хранит три записи и повторяет каждую в консоли.
export const config: ApplicationConfig = {
  providers: [provideAudit({ limit: 3 }, entry => console.log('журнал:', entry.text))],
};

@Component({
  selector: 'lesson-preview',
  imports: [AuditPanel, ProvidersExample],
  template: `
    <section class="preview"><p class="label">Разобранный пример</p><providers-example /></section>
    <section class="preview">
      <p class="label">Ваш журнал</p>
      <p>Общий журнал: <button type="button" (click)="log.add('общее событие')">Записать</button> записей {{ log.entries().length }}</p>
      <div class="columns"><audit-panel name="Склад" /> <audit-panel name="Касса" /></div>
    </section>
  `,
  styles: `.columns { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }`,
})
export class Preview {
  protected readonly log = inject(AuditLog);
}
