// Готовый файл: рамка приложения. Имя, выход, полоса ожидания и сообщения.
import { Component, inject, signal } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { Busy } from './parts/busy';
import { explain } from './parts/explain';
import { Session } from './parts/session';
import { ToastList } from './parts/toast-list';

@Component({
  selector: 'app-frame',
  imports: [RouterOutlet, ToastList],
  template: `
    <div class="bar" [class.on]="busy.active()" role="status">{{ busy.active() ? 'Ждём ответа сервера…' : '' }}</div>
    <header>
      <strong>Кабинет поддержки</strong>
      @if (session.user(); as user) { <span class="who">{{ user.name }}</span> <button type="button" class="sign-out" (click)="signOut()">Выйти</button> }
    </header>
    @if (problem()) { <p class="problem" role="alert">{{ problem() }}</p> }
    <main><router-outlet /></main>
    <toast-list class="toasts" />
  `,
})
export class Frame {
  protected readonly busy = inject(Busy);
  protected readonly session = inject(Session);
  protected readonly problem = signal('');
  private readonly router = inject(Router);

  protected signOut(): void {
    this.problem.set('');
    this.session.signOut().subscribe({
      next: () => this.router.navigateByUrl('/login'),
      error: (error: unknown) => this.problem.set(`Выйти не удалось. ${explain(error)}`),
    });
  }
}
