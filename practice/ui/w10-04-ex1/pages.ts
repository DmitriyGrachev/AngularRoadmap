// Готовый файл: страницы, для которых нужен вход.
import { HttpClient } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { switchMap } from 'rxjs';
import { explain } from './explain';
import { toLoadState } from './load-state';
import { Session } from './session';

@Component({
  selector: 'app-frame',
  imports: [RouterLink, RouterOutlet],
  template: `
    <nav>
      <a routerLink="/">Начало</a> <a routerLink="/files">Файлы</a>
      @if (session.isAdmin()) { <a class="report" href="/api/reports/issues.csv">Отчёт</a> }
      @if (session.user(); as user) {
        <span class="who">{{ user.name }}</span> <button type="button" class="sign-out" (click)="signOut()">Выйти</button>
      } @else { <a class="who" routerLink="/login">Войти</a> }
    </nav>
    @if (problem()) { <p class="problem" role="alert">{{ problem() }}</p> }
    <router-outlet />
  `,
})
export class AppFrame {
  protected readonly session = inject(Session);
  protected readonly problem = signal('');
  private readonly router = inject(Router);

  constructor() {
    // Имя в шапке нужно и на открытых страницах. Лишнего запроса не будет: ответ общий с guard.
    this.session.restore().subscribe();
  }

  protected signOut(): void {
    this.problem.set('');
    this.session.signOut().subscribe({
      next: () => this.router.navigateByUrl('/'),
      error: (error: unknown) => this.problem.set(`Выйти не удалось. ${explain(error)}`),
    });
  }
}

@Component({ selector: 'home-page', template: `<h1>Начало</h1><p>Эту страницу видят все.</p>` })
export class HomePage {}

interface StoredFile { id: string; name: string; size: number }

@Component({
  selector: 'files-page',
  template: `
    <h1>Файлы</h1>
    <button type="button" class="reload" (click)="attempt.set(attempt() + 1)">Обновить</button>
    @let current = state();
    @switch (current.kind) {
      @case ('loading') { <p class="loading">Загружаем файлы…</p> }
      @case ('failed') { <p class="failed" role="alert">{{ current.message }}</p> }
      @case ('ready') { <p class="total">Файлов: {{ current.value.length }}</p> }
    }
  `,
})
export class FilesPage {
  private readonly http = inject(HttpClient);
  protected readonly attempt = signal(0);
  protected readonly state = toSignal(toObservable(this.attempt).pipe(switchMap(() => toLoadState(this.http.get<StoredFile[]>('/api/files')))), { initialValue: { kind: 'loading' as const } });
}
