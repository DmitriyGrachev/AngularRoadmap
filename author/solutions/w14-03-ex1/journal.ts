import { afterNextRender, Component, computed, ElementRef, inject, Injector, signal } from '@angular/core';
import { type Call, CALLS, RESULT_LABELS } from './calls';
import { LongText } from './long-text';

@Component({
  selector: 'call-journal',
  imports: [LongText],
  template: `
    <h2 tabindex="-1" class="title">Журнал звонков</h2>
    <div class="tools">
      <label>Поиск <input #field type="search" placeholder="Имя" [value]="query()" (input)="query.set(field.value)" /></label>
      <button type="button" class="refresh" aria-label="Обновить" (click)="refresh()"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M13 3v4H9M3 13V9h4M4 7a4.5 4.5 0 0 1 8-1M12 9a4.5 4.5 0 0 1-8 1" fill="none" stroke="currentColor" stroke-width="1.6" /></svg></button>
    </div>
    <p class="message" role="status">{{ visible().length ? 'Найдено звонков: ' + visible().length : 'Ничего не найдено' }}</p>
    <ul class="list">
      @for (call of visible(); track call.id) {
        <li class="row">
          <button type="button" class="open" [attr.aria-expanded]="opened() === call.id" [attr.aria-controls]="opened() === call.id ? 'note-' + call.id : null" (click)="toggle(call)">{{ call.name }}</button>
          <span class="time">{{ call.time }}</span>
          <span class="result {{ call.result }}">{{ labels[call.result] }}</span>
          <button type="button" class="remove" [attr.aria-label]="'Удалить звонок: ' + call.name" (click)="remove(call)">✕</button>
          @if (opened() === call.id) { <div class="note" [id]="'note-' + call.id"><long-text [text]="call.note || 'Заметки нет.'" /></div> }
        </li>
      }
    </ul>
  `,
  styles: `
    :host { display: block; container-type: inline-size; }
    .tools { display: flex; gap: 10px; align-items: end; }
    .tools label { display: grid; flex: 1; min-width: 0; max-width: 320px; }
    .tools input { width: 100%; }
    .list { margin: 0; padding: 0; list-style: none; }
    .row { display: grid; grid-template-columns: minmax(0, 1fr) auto 7.5rem auto; gap: 4px 14px; align-items: center; padding: 8px 0; border-bottom: 1px solid #e3e9eb; }
    .open { justify-self: start; padding: 4px 0; border: 0; background: none; font-weight: 600; text-align: left; cursor: pointer; }
    .time { color: #526975; }
    .result::before { content: ''; display: inline-block; width: 10px; height: 10px; margin-right: 6px; border-radius: 50%; background: #2c7a4b; }
    .missed::before { background: #c0392b; }
    .callback::before { background: #dc8600; }
    .note { grid-column: 1 / -1; }
    @container (max-width: 420px) {
      .row { grid-template-columns: minmax(0, 1fr) auto; }
      .result { grid-row: 2; grid-column: 1; }
      .time { grid-row: 1; grid-column: 2; }
      .remove { grid-row: 2; grid-column: 2; }
    }
  `,
})
export class CallJournal {
  protected readonly labels = RESULT_LABELS;
  protected readonly query = signal('');
  protected readonly opened = signal<string | null>(null);
  protected readonly calls = signal(CALLS);
  protected readonly visible = computed(() => this.calls().filter(call => call.name.toLowerCase().includes(this.query().trim().toLowerCase())));
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  protected toggle(call: Call): void { this.opened.update(id => id === call.id ? null : call.id); }

  protected refresh(): void { this.calls.set(CALLS); }

  protected remove(call: Call): void {
    const at = this.visible().indexOf(call);
    this.calls.update(calls => calls.filter(other => other !== call));
    // Нажатая кнопка исчезла. Фокус получает кнопка строки, которая встала на это место, иначе заголовок.
    afterNextRender(() => {
      const buttons = this.element.querySelectorAll<HTMLElement>('.remove');
      (buttons[Math.min(at, buttons.length - 1)] ?? this.element.querySelector<HTMLElement>('.title'))?.focus();
    }, { injector: this.injector });
  }
}
