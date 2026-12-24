// Готовый файл.
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'not-found-page',
  imports: [RouterLink],
  template: `
    <h1>Страница не найдена</h1>
    <a routerLink="/issues">К списку заявок</a>
  `,
})
export class NotFoundPage {}
