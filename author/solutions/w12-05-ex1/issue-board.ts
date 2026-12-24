import { A11yModule, LiveAnnouncer } from '@angular/cdk/a11y';
import { type CdkDragDrop, DragDropModule } from '@angular/cdk/drag-drop';
import { OverlayModule } from '@angular/cdk/overlay';
import { afterNextRender, Component, computed, ElementRef, inject, Injector, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { explain } from './explain';
import { Issues } from './issues';
import { type Issue, type IssueStatus, STATUS_LABELS, STATUSES } from './models';

/** Доска: заявку переносят в другую колонку мышью или с клавиатуры. */
@Component({
  selector: 'issue-board',
  imports: [A11yModule, DragDropModule, OverlayModule],
  templateUrl: './issue-board.html',
})
export class IssueBoard {
  private readonly api = inject(Issues);
  private readonly announcer = inject(LiveAnnouncer);
  private readonly injector = inject(Injector);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);

  protected readonly labels = STATUS_LABELS;
  protected readonly issues = signal<readonly Issue[]>([]);
  /** Три колонки — три взгляда на один список. */
  protected readonly columns = computed(() =>
    STATUSES.map(status => ({ status, issues: this.issues().filter(issue => issue.status === status) })));
  /** Номера заявок, о которых сервер ещё не ответил. */
  protected readonly busy = signal<ReadonlySet<string>>(new Set());
  /** Номер заявки, для которой выбирают колонку. */
  protected readonly choosing = signal<string | null>(null);
  protected readonly failure = signal<string | null>(null);

  constructor() {
    this.api.first(10).pipe(takeUntilDestroyed()).subscribe(issues => this.issues.set(issues));
  }

  protected others(issue: Issue): IssueStatus[] {
    return STATUSES.filter(status => status !== issue.status);
  }

  protected drop({ item, container }: CdkDragDrop<IssueStatus, IssueStatus, Issue>): void {
    this.move(item.data, container.data);
  }

  protected choose({ id }: Issue): void {
    if (!this.busy().has(id)) this.choosing.set(id);
  }

  /** Карточка сразу ложится туда, куда её положили. Отказ сервера возвращает её назад. */
  protected move({ id, status: from }: Issue, to: IssueStatus): void {
    if (from === to) return;
    this.failure.set(null);
    this.place(id, to);
    this.busy.update(busy => new Set(busy).add(id));
    this.api.move(id, to).pipe(finalize(() => this.busy.update(busy => new Set([...busy].filter(other => other !== id))))).subscribe({
      next: () => void this.announcer.announce(`${id} в колонке «${STATUS_LABELS[to]}»`),
      error: (error: unknown) => {
        this.place(id, from);
        this.failure.set(`${id} снова в колонке «${STATUS_LABELS[from]}». ${explain(error)}`);
      },
    });
  }

  /** В другой колонке карточка рисуется заново. Если фокус был на ней, переносим его на новую кнопку. */
  private place(id: string, status: IssueStatus): void {
    const focused = this.choosing() === id || document.activeElement?.id === `move-${id}`;
    this.choosing.set(null);
    this.issues.update(issues => issues.map(issue => issue.id === id ? { ...issue, status } : issue));
    if (focused) afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(`#move-${id}`)?.focus(), { injector: this.injector });
  }
}
