// Готовый файл: вставьте любой JSON и посмотрите, что скажет ваша схема.
import { JsonPipe } from '@angular/common';
import { Component, computed, signal } from '@angular/core';
import { issueSchema } from './issue.schema';

const SAMPLES: Record<string, string> = {
  верная: '{ "id": "ISS-001", "title": "Не приходит письмо", "description": "", "status": "OPEN", "priority": "HIGH", "createdAt": "2026-10-01T09:00:00Z", "secret": 42 }',
  'после обновления': '{ "id": "ISS-001", "title": "Не приходит письмо", "description": "", "status": "NEW", "priority": "HIGH", "created": "2026-10-01T09:00:00Z" }',
  '30 февраля': '{ "id": 7, "title": "Отчёт", "description": null, "status": "DONE", "priority": "LOW", "createdAt": "2026-02-30T09:00:00Z" }',
};

@Component({
  selector: 'schema-playground',
  imports: [JsonPipe],
  template: `
    <p>@for (name of names; track name) { <button type="button" (click)="source.set(samples[name])">{{ name }}</button> }</p>
    <textarea aria-label="JSON" rows="4" [value]="source()" (input)="source.set($any($event.target).value)"></textarea>
    @let answer = result();
    @if (answer.kind === 'broken') { <p>Это не JSON: {{ answer.message }}</p> }
    @if (answer.kind === 'checked') {
      @if (answer.checked.ok) { <p>Подходит:</p><pre class="preview-log">{{ answer.checked.value | json }}</pre> }
      @else {
        <p>Не подходит, несовпадений: {{ answer.checked.problems.length }}</p>
        <ul>@for (problem of answer.checked.problems; track $index) { <li><code>{{ problem.path || 'ответ' }}</code>: ожидалось {{ problem.expected }}, получено {{ (problem.actual | json) ?? 'undefined' }}</li> }</ul>
      }
    }
  `,
  styles: 'textarea { box-sizing: border-box; width: 100%; font: 14px/1.5 ui-monospace, Consolas, monospace; } button { margin: 0 8px 4px 0; }',
})
export class Playground {
  protected readonly samples = SAMPLES;
  protected readonly names = Object.keys(SAMPLES);
  protected readonly source = signal(SAMPLES['верная']);
  protected readonly result = computed(() => {
    let value: unknown;
    try { value = JSON.parse(this.source()); } catch (error) { return { kind: 'broken' as const, message: (error as Error).message }; }
    return { kind: 'checked' as const, checked: issueSchema(value) };
  });
}
