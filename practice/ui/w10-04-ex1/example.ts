import { DOCUMENT } from '@angular/common';
import { Component, inject, signal } from '@angular/core';

/** Что из cookie видит код страницы. Полный список — в DevTools: Application → Cookies. */
@Component({
  selector: 'cookie-example',
  template: `
    <button type="button" (click)="look()">Посмотреть</button>
    <ul>
      @for (name of names(); track name) { <li>{{ name }}</li> }
      @empty { <li>Код страницы не видит ни одной</li> }
    </ul>
  `,
})
export class CookieExample {
  private readonly document = inject(DOCUMENT);
  protected readonly names = signal(this.read());

  protected look(): void { this.names.set(this.read()); }
  private read(): string[] { return this.document.cookie.split('; ').filter(Boolean).map(pair => pair.split('=')[0]); }
}
