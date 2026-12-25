import { CdkVirtualScrollViewport, ScrollingModule } from '@angular/cdk/scrolling';
import { Component, computed, DestroyRef, inject, input, signal, viewChild } from '@angular/core';
import { DayReport } from './day-report';
import type { Entry } from './journal';

/** Создать форматтер дорого, отформатировать им дату — нет. Поэтому он один на всё приложение. */
const WHEN = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Europe/Moscow' });

@Component({
  selector: 'journal-page',
  imports: [DayReport, ScrollingModule],
  templateUrl: './journal-page.html',
  styleUrl: './journal-page.css',
})
export class JournalPage {
  readonly entries = input.required<readonly Entry[]>();

  protected readonly query = signal('');
  protected readonly reportOpen = signal(false);
  protected readonly seconds = signal(0);
  protected readonly rows = computed(() => {
    const wanted = this.query().trim().toLowerCase();
    return this.entries().filter(({ who, action, object }) => `${who} ${action} ${object}`.toLowerCase().includes(wanted));
  });
  private readonly area = viewChild.required(CdkVirtualScrollViewport);

  constructor() {
    const clock = setInterval(() => this.seconds.update(seconds => seconds + 5), 5000);
    inject(DestroyRef).onDestroy(() => clearInterval(clock));
  }

  protected search(text: string): void {
    this.query.set(text);
    this.area().scrollToIndex(0);
  }

  /** Шаблон вызывает её только для строк, которые сейчас нарисованы. */
  protected when(at: string): string {
    return WHEN.format(new Date(at));
  }
}
