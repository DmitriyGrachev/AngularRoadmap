import { afterNextRender, Component, computed, type ElementRef, inject, Injector, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { distinctUntilChanged, filter, map, skip } from 'rxjs';
import { explain } from './explain';
import { IssueAutosave } from './issue-autosave';
import { IssueService } from './issue.service';
import { type Connection, Live } from './live';
import { Questions } from './questions';
import { ReleaseNotice } from './release-notice';
import { troubled } from './save-queue';
import { Saved } from './saved';
import { Session } from './session';
import { SignInAgain } from './sign-in-again';
import { SignInDialog } from './sign-in-dialog';
import { StepMarks } from './step-marks';

const CONNECTION: Record<Connection, string> = { connecting: 'Подключаемся…', online: 'Обновляется само', lost: 'Нет связи: данные могли устареть' };

/** Рамка приложения: видна на каждой странице. */
@Component({
  selector: 'app-root',
  imports: [ReleaseNotice, RouterLink, RouterOutlet, SignInDialog],
  templateUrl: './app.html',
})
export class App {
  protected readonly service = inject(IssueService);
  protected readonly saved = inject(Saved);
  protected readonly session = inject(Session);
  protected readonly again = inject(SignInAgain);
  private readonly router = inject(Router);
  private readonly questions = inject(Questions);
  private readonly injector = inject(Injector);
  private readonly queues = [inject(IssueAutosave), inject(StepMarks)];
  /** Заявки, в которых что-то никак не сохранится. */
  protected readonly troubled = computed(() => [...new Set(this.queues.flatMap(troubled))]);
  protected readonly connection = inject(Live).connection;
  protected readonly connectionText = CONNECTION;
  /** Почему не удалось выйти. */
  protected readonly stuck = signal('');
  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');

  constructor() {
    // Открылась другая страница — фокус в её начало, как при обычной загрузке. Сменился только отбор — человек ещё печатает.
    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd),
      map(event => event.urlAfterRedirects.split(/[?#]/)[0]),
      distinctUntilChanged(),
      skip(1),
      takeUntilDestroyed(),
    ).subscribe(() => this.main().nativeElement.focus());
  }

  /** Вместе со строкой «Вход закончился» исчезнет и нажатая кнопка, поэтому фокус — на содержание. */
  protected enterAgain(): void {
    this.again.ask().pipe(filter(Boolean)).subscribe(() => afterNextRender(() => this.main().nativeElement.focus(), { injector: this.injector }));
  }

  /** Все вопросы о несохранённом — до выхода: после него сохранять будет нечем. */
  protected async leave(): Promise<void> {
    if (this.troubled().length > 0 && !this.questions.leave()) return;
    if (!await this.router.navigateByUrl('/login')) return;
    this.stuck.set('');
    this.session.signOut().subscribe({ error: (error: unknown) => this.stuck.set(`Выйти не удалось. ${explain(error)}`) });
  }
}
