import { Component, computed, inject, signal } from '@angular/core';
import { IssueStore } from './issue-store';
import { type Issue, STATUS_LABELS } from './issues';

const PAGE_SIZE = 3;

// Сейчас всё состояние лежит в обычных полях страницы. Найдите каждому значению своё место.
@Component({
  selector: 'workspace-page',
  template: `
    <div [class.compact]="compact()">
      <label>Статус
        <select #select [value]="status()" (change)="status.set(select.value)">
          <option value="ALL">Любой</option>
          <option value="OPEN">{{ labels.OPEN }}</option>
          <option value="DONE">{{ labels.DONE }}</option>
        </select>
      </label>
      <label><input type="checkbox" #view [checked]="compact()" (change)="compact.set(view.checked)" /> Плотный вид</label>

      <div class="columns">
        <div>
          <ul>
            @for (issue of visible(); track issue.id) {
              <li><button type="button" [attr.aria-pressed]="issue.id === selected()?.id" (click)="selected.set(issue)">{{ issue.title }}</button></li>
            } @empty {
              <li>Ничего не найдено</li>
            }
          </ul>
          <p>
            <button type="button" class="previous" [disabled]="page() === 1" (click)="page.set(page() - 1)">←</button>
            <span class="place">Страница {{ page() }} из {{ pages() }}</span>
            <button type="button" class="next" [disabled]="page() === pages()" (click)="page.set(page() + 1)">→</button>
          </p>
        </div>

        @if (selected(); as issue) {
          <div class="details">
            <h2>{{ issue.title }}</h2>
            <label>Заметка <textarea #note rows="3" [value]="draft()" (input)="draft.set(note.value)"></textarea></label>
            <button type="button" class="save" [disabled]="draft() === issue.note" (click)="store.saveNote(issue.id, draft())">Сохранить</button>
          </div>
        }
      </div>
    </div>
  `,
})
export class WorkspacePage {
  protected readonly labels = STATUS_LABELS;
  protected readonly store = inject(IssueStore);

  protected readonly status = signal('ALL');
  protected readonly page = signal(1);
  protected readonly selected = signal<Issue | undefined>(undefined);
  protected readonly draft = signal('');
  protected readonly compact = signal(false);

  private readonly found = computed(() => this.store.issues().filter(issue => this.status() === 'ALL' || issue.status === this.status()));
  protected readonly pages = computed(() => Math.max(1, Math.ceil(this.found().length / PAGE_SIZE)));
  protected readonly visible = computed(() => this.found().slice((this.page() - 1) * PAGE_SIZE, this.page() * PAGE_SIZE));
}
