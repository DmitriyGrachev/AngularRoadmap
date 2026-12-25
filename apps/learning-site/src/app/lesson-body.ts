import { Component, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import type { Block } from './lesson-blocks';

/** Prose and code of a lesson. Everything except answers can be copied. */
@Component({
  selector: 'app-lesson-body',
  host: { class: 'lesson-prose', '(click)': 'follow($event)' },
  template: `
    @for (block of blocks(); track $index) {
      @if (block.kind === 'prose') { <div [innerHTML]="block.html"></div> }
      @else {
        <figure class="code-block" [class.answer]="block.answer">
          @if (block.title) {
            <figcaption><span>{{ block.title }}</span>
              @if (!block.answer) { <button type="button" (click)="copy($index, block.source)">{{ note()?.block === $index ? note()?.text : 'Копировать' }}</button> }
            </figcaption>
          }
          <pre><code [innerHTML]="block.html"></code></pre>
        </figure>
      }
    }
    <p class="visually-hidden" role="status">{{ note()?.text }}</p>
  `,
})
export class LessonBody {
  readonly blocks = input.required<Block[]>();
  protected readonly note = signal<{ block: number; text: string } | null>(null);
  private readonly router = inject(Router);

  protected async copy(block: number, source: string) {
    let text = 'Скопировано';
    try { await navigator.clipboard.writeText(source); } catch { text = 'Не вышло: выдели текст'; }
    const note = { block, text };
    this.note.set(note);
    setTimeout(() => { if (this.note() === note) this.note.set(null); }, 2500);
  }

  /** Links between lessons open without reloading the site. */
  protected follow(event: MouseEvent) {
    const href = (event.target as HTMLElement).closest('a')?.getAttribute('href');
    if (!href?.startsWith('/') || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    void this.router.navigateByUrl(href);
  }
}
