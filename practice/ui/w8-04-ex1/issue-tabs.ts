// Готовый файл: две вкладки заявки.
import { Component, input } from '@angular/core';
import type { Issue } from './issues';

@Component({ selector: 'description-tab', template: `<p>{{ issue().description }}</p>` })
export class DescriptionTab {
  readonly issue = input.required<Issue>();
}

@Component({
  selector: 'comments-tab',
  template: `
    <ul>
      @for (comment of issue().comments; track $index) {
        <li>{{ comment }}</li>
      } @empty {
        <li>Обсуждения пока нет</li>
      }
    </ul>
  `,
})
export class CommentsTab {
  readonly issue = input.required<Issue>();
}
