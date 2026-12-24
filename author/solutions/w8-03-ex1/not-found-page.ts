import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'not-found-page',
  imports: [RouterLink],
  template: `
    <h1>Страница не найдена</h1>
    <p>Проверьте адрес или вернитесь <a routerLink="/issues">к списку заявок</a>.</p>
  `,
})
export class NotFoundPage {}
