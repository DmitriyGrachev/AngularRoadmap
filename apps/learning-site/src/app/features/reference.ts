import { Component, signal } from '@angular/core';
import { LessonBody } from '../lesson-body';
import { lessonSource, openHeading } from '../lesson-source';

@Component({
  selector: 'app-reference', imports: [LessonBody],
  template: `
    <div class="lesson-layout reference">
      <article class="lesson-content">
        <div class="lesson-heading"><h1>Справочник</h1></div>
        @if (source.loading()) { <div class="loading-state"><span class="loader"></span>Открываем справочник…</div> }
        @else if (source.error()) { <div class="notice warning" role="alert">{{ source.error() }}<button class="button secondary" (click)="source.reload()">Повторить</button></div> }
        @else { <app-lesson-body [blocks]="source.blocks()" /> }
      </article>
      <aside class="lesson-rail">
        @if (source.headings().length) {
          <div class="toc"><h2>Разделы</h2>@for (heading of source.headings(); track heading.index) { <button [class.subheading]="heading.depth > 2" (click)="openHeading(heading.index)">{{ heading.text }}</button> }</div>
        }
      </aside>
    </div>
  `
})
export class Reference {
  source = lessonSource(signal('content/reference.md'));
  openHeading = openHeading;
}
