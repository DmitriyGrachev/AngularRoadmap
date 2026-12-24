// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w14-03
import { Component, type ElementRef, signal, viewChild } from '@angular/core';
import { audit } from './audit';
import { CALLS } from './calls';
import { HeightsExample } from './example';
import { CallJournal } from './journal';
import { LongText } from './long-text';

@Component({
  selector: 'lesson-preview',
  imports: [CallJournal, HeightsExample, LongText],
  template: `
    <section class="preview"><h2>Разобранный пример: прочитать и записать</h2><heights-example /></section>
    <section class="preview">
      <p><button type="button" (click)="check()">Проверить axe</button></p>
      @if (found(); as lines) { <ul class="audit">@for (line of lines; track line) { <li>{{ line }}</li> } @empty { <li>axe ничего не нашёл. Теперь пройдите страницу клавиатурой.</li> }</ul> }
      <div class="columns"><div #wide><call-journal /></div><aside aria-label="Узкая колонка"><call-journal /></aside></div>
    </section>
    <section class="preview">
      <h2>Длинный текст</h2>
      <p><label>Ширина колонки <input type="range" min="160" max="900" [value]="width()" (input)="width.set($any($event.target).valueAsNumber)" /> {{ width() }}</label></p>
      <div [style.max-width.px]="width()">@for (call of calls; track call.id) { <h3>{{ call.name }}</h3><long-text [text]="call.note" /> }</div>
    </section>
  `,
  styles: '.columns { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: 40px; } @media (max-width: 800px) { .columns { grid-template-columns: minmax(0, 1fr); } }',
})
export class Preview {
  protected readonly calls = CALLS.filter(call => call.note);
  protected readonly width = signal(600);
  protected readonly found = signal<string[] | null>(null);
  private readonly wide = viewChild.required<ElementRef<HTMLElement>>('wide');

  protected async check(): Promise<void> { this.found.set(await audit(this.wide().nativeElement, { contrast: true })); }
}
