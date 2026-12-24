import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { Router } from '@angular/router';
import { IssueStore } from './issue-store';
import { type Issue, STATUS_LABELS, type Status } from './issues';
import { Preferences } from './preferences';

const PAGE_SIZE = 3;
const isStatus = (value: string | undefined): value is Status => value === 'OPEN' || value === 'DONE';

@Component({
  selector: 'workspace-page',
  template: `
    <div [class.compact]="preferences.compact()">
      <label>Статус
        <select #select [value]="filter()" (change)="open({ status: select.value === 'ALL' ? null : select.value, page: null })">
          <option value="ALL">Любой</option>
          <option value="OPEN">{{ labels.OPEN }}</option>
          <option value="DONE">{{ labels.DONE }}</option>
        </select>
      </label>
      <label><input type="checkbox" #view [checked]="preferences.compact()" (change)="preferences.compact.set(view.checked)" /> Плотный вид</label>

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
            <button type="button" class="previous" [disabled]="current() === 1" (click)="open({ page: current() - 1 })">←</button>
            <span class="place">Страница {{ current() }} из {{ pages() }}</span>
            <button type="button" class="next" [disabled]="current() === pages()" (click)="open({ page: current() + 1 })">→</button>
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
  /** Из адреса: ссылка должна открывать тот же список. */
  readonly status = input<string>();
  readonly page = input<string>();

  protected readonly labels = STATUS_LABELS;
  protected readonly store = inject(IssueStore);
  protected readonly preferences = inject(Preferences);
  private readonly router = inject(Router);

  /** Выводится из адреса и заявок. */
  protected readonly filter = computed(() => { const status = this.status(); return isStatus(status) ? status : 'ALL'; });
  private readonly found = computed(() => this.store.issues().filter(issue => this.filter() === 'ALL' || issue.status === this.filter()));
  protected readonly pages = computed(() => Math.max(1, Math.ceil(this.found().length / PAGE_SIZE)));
  protected readonly current = computed(() => Math.min(this.pages(), Math.max(1, Math.trunc(Number(this.page())) || 1)));
  protected readonly visible = computed(() => this.found().slice((this.current() - 1) * PAGE_SIZE, this.current() * PAGE_SIZE));

  /** Выбирает человек. Если выбранной заявки больше нет на странице, берём первую. */
  protected readonly selected = linkedSignal<readonly Issue[], Issue | undefined>({
    source: this.visible,
    computation: (visible, previous) => visible.find(issue => issue.id === previous?.value?.id) ?? visible[0],
  });
  /** Черновик выбранной заявки: у каждой начинается с её заметки. */
  protected readonly draft = linkedSignal(() => this.selected()?.note ?? '');

  protected open(queryParams: Record<string, string | number | null>): void {
    this.router.navigate([], { queryParams, queryParamsHandling: 'merge' });
  }
}
