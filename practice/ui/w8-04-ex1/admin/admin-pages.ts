// Готовый файл: страницы раздела «Управление».
import { Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';

@Component({
  selector: 'admin-section',
  imports: [RouterLink, RouterOutlet],
  template: `
    <h1>Управление</h1>
    <p><a routerLink="users">Сотрудники</a> <a routerLink="log">Журнал</a></p>
    <router-outlet />
  `,
})
export class AdminSection {}

@Component({ selector: 'users-page', template: `<p>Оля, Павел</p>` })
export class UsersPage {}

@Component({ selector: 'log-page', template: `<p>Сегодня событий нет</p>` })
export class LogPage {}
