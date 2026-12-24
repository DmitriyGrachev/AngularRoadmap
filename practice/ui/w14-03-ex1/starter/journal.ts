import { Component, computed, signal } from '@angular/core';
import { type Call, CALLS, RESULT_LABELS } from './calls';
import { LongText } from './long-text';

// TODO: страница выглядит прилично, но пользоваться ею могут не все. Начните с проверки axe
@Component({
  selector: 'call-journal',
  imports: [LongText],
  template: `
    <h2 class="title">Журнал звонков</h2>
    <div class="tools">
      <input #field type="search" placeholder="Поиск по имени" [value]="query()" (input)="query.set(field.value)" />
      <button type="button" class="refresh" (click)="refresh()"><svg viewBox="0 0 16 16" width="16" height="16"><path d="M13 3v4H9M3 13V9h4M4 7a4.5 4.5 0 0 1 8-1M12 9a4.5 4.5 0 0 1-8 1" fill="none" stroke="currentColor" stroke-width="1.6" /></svg></button>
    </div>
    @if (query()) { <p class="message">{{ visible().length ? 'Найдено звонков: ' + visible().length : 'Ничего не найдено' }}</p> }
    <ul class="list">
      @for (call of visible(); track call.id) {
        <div class="row" (click)="toggle(call)">
          <span class="open">{{ call.name }}</span>
          <span class="time">{{ call.time }}</span>
          <span class="result {{ call.result }}" [title]="labels[call.result]"></span>
          <span aria-hidden="true"><button type="button" class="remove" tabindex="2" (click)="remove(call); $event.stopPropagation()">✕</button></span>
          @if (opened() === call.id) { <div class="note"><h5>Заметка</h5><long-text [text]="call.note || 'Заметки нет.'" /></div> }
        </div>
      }
    </ul>
  `,
  styles: `
    :host { display: block; }
    :focus { outline: none; }
    .tools { display: flex; gap: 10px; align-items: end; }
    .tools input { flex: 1; min-width: 0; max-width: 320px; }
    .list { margin: 0; padding: 0; list-style: none; }
    .row { display: grid; grid-template-columns: minmax(0, 1fr) auto 7.5rem auto; gap: 4px 14px; align-items: center; padding: 8px 0; border-bottom: 1px solid #e3e9eb; cursor: pointer; }
    .open { font-weight: 600; }
    .time { color: #a9b4ba; }
    .result::before { content: ''; display: inline-block; width: 10px; height: 10px; margin-right: 6px; border-radius: 50%; background: #2c7a4b; }
    .missed::before { background: #c0392b; }
    .callback::before { background: #dc8600; }
    .note { grid-column: 1 / -1; }
    @media (max-width: 600px) {
      .row { grid-template-columns: minmax(0, 1fr) auto; }
    }
  `,
})
export class CallJournal {
  protected readonly labels = RESULT_LABELS;
  protected readonly query = signal('');
  protected readonly opened = signal<string | null>(null);
  protected readonly calls = signal(CALLS);
  protected readonly visible = computed(() => this.calls().filter(call => call.name.toLowerCase().includes(this.query().trim().toLowerCase())));

  protected toggle(call: Call): void { this.opened.update(id => id === call.id ? null : call.id); }

  protected refresh(): void { this.calls.set(CALLS); }

  protected remove(call: Call): void { this.calls.update(calls => calls.filter(other => other !== call)); }
}
