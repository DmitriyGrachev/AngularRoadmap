import { Component, type ElementRef, input, signal, viewChild } from '@angular/core';
import { DayReport } from './day-report';
import type { Entry } from './journal';

interface Row extends Entry { readonly when: string }

// Всё работает верно. TODO: сделайте страницу быстрой, ничего не потеряв. Условия — в README.md.
@Component({
  selector: 'journal-page',
  imports: [DayReport],
  templateUrl: './journal-page.html',
  styleUrl: './journal-page.css',
})
export class JournalPage {
  readonly entries = input.required<readonly Entry[]>();

  protected readonly query = signal('');
  protected readonly hovered = signal<number | null>(null);
  protected readonly reportOpen = signal(false);
  protected readonly seconds = signal(0);
  private readonly area = viewChild.required<ElementRef<HTMLElement>>('area');

  constructor() {
    setInterval(() => this.seconds.update(seconds => seconds + 5), 5000);
  }

  protected rows(): Row[] {
    const wanted = this.query().trim().toLowerCase();
    return this.entries()
      .filter(({ who, action, object }) => `${who} ${action} ${object}`.toLowerCase().includes(wanted))
      .map(entry => ({ ...entry, when: this.when(entry.at) }));
  }

  protected search(text: string): void {
    this.query.set(text);
    this.area().nativeElement.scrollTop = 0;
  }

  private when(at: string): string {
    return new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Europe/Moscow' }).format(new Date(at));
  }
}
