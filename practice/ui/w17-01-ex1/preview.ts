// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w17-01
import { JsonPipe, registerLocaleData } from '@angular/common';
import localeRu from '@angular/common/locales/ru';
import { type ApplicationConfig, Component, LOCALE_ID, signal } from '@angular/core';
import { PhoneLists } from './example';
import { PURCHASE, type PurchaseDraft } from './purchase';
import { PurchaseEditor } from './purchase-editor';

registerLocaleData(localeRu);
export const config: ApplicationConfig = { providers: [{ provide: LOCALE_ID, useValue: 'ru' }] };

@Component({
  selector: 'lesson-preview',
  imports: [JsonPipe, PhoneLists, PurchaseEditor],
  template: `
    <section class="preview">
      <h2>Закупка</h2>
      <purchase-editor #editor [purchase]="purchase" (saved)="draft.set($event)" />
      <p class="ask"><button type="button" (click)="answer.set(editor.hasChanges())">Есть ли правки?</button> {{ answer() ?? '' }}</p>
      @if (draft(); as sent) { <pre class="preview-log">Ушло бы на сервер: {{ sent | json }}</pre> }
    </section>
    <section class="preview"><h2>Разобранный пример: за кем следит курсор</h2><phone-lists /></section>
  `,
})
export class Preview {
  protected readonly purchase = PURCHASE;
  protected readonly draft = signal<PurchaseDraft | null>(null);
  protected readonly answer = signal<boolean | null>(null);
}
