// Готовый файл: общая рамка страниц. Подключите её в routes.ts.
import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Session } from './session';

@Component({
  selector: 'app-shell',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <header>
      <a routerLink="/issues" routerLinkActive="active">Заявки</a>
      <a routerLink="/profile" routerLinkActive="active">Профиль</a>
      @if (session.user()?.role === 'ADMIN') {
        <a routerLink="/admin" routerLinkActive="active">Управление</a>
      }
      <input type="search" aria-label="Поиск" placeholder="Поиск" />
      <span>{{ session.user()?.name }}</span>
      <button type="button" class="exit" (click)="exit()">Выйти</button>
    </header>
    @if (router.currentNavigation()) {
      <p class="loading" role="status">Открываем страницу…</p>
    }
    <main><router-outlet /></main>
  `,
})
export class AppShell {
  protected readonly session = inject(Session);
  protected readonly router = inject(Router);

  /** Сначала переход: его может отменить несохранённый текст. */
  protected async exit(): Promise<void> {
    if (await this.router.navigateByUrl('/login')) this.session.signOut();
  }
}
