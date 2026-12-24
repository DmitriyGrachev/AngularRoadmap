import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  template: `
    <section class="notice">
      <h1>Страница не найдена</h1>
      <a routerLink="/issues">К списку заявок</a>
    </section>
  `,
})
export class NotFound {}
