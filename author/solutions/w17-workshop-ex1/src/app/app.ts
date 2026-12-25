import { Component, computed, type ElementRef, inject, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { distinctUntilChanged, filter, map, skip } from 'rxjs';
import { IssueAutosave } from './issue-autosave';
import { IssueService } from './issue.service';
import { type Connection, Live } from './live';
import { troubled } from './save-queue';
import { Saved } from './saved';
import { StepMarks } from './step-marks';

const CONNECTION: Record<Connection, string> = { connecting: 'Подключаемся…', online: 'Обновляется само', lost: 'Нет связи: данные могли устареть' };

/** Рамка приложения: видна на каждой странице. */
@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterOutlet],
  templateUrl: './app.html',
})
export class App {
  protected readonly service = inject(IssueService);
  protected readonly saved = inject(Saved);
  private readonly queues = [inject(IssueAutosave), inject(StepMarks)];
  /** Заявки, в которых что-то никак не сохранится. */
  protected readonly troubled = computed(() => [...new Set(this.queues.flatMap(troubled))]);
  protected readonly connection = inject(Live).connection;
  protected readonly connectionText = CONNECTION;
  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');

  constructor() {
    // Открылась другая страница — фокус в её начало, как при обычной загрузке. Сменился только отбор — человек ещё печатает.
    inject(Router).events.pipe(
      filter(event => event instanceof NavigationEnd),
      map(event => event.urlAfterRedirects.split(/[?#]/)[0]),
      distinctUntilChanged(),
      skip(1),
      takeUntilDestroyed(),
    ).subscribe(() => this.main().nativeElement.focus());
  }
}
