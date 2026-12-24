import { Component, computed, input } from '@angular/core';
import { ISSUES } from './issues';
import { CommentsTab, DescriptionTab } from './issue-tabs';

// Сейчас страница сама ищет заявку и показывает всё подряд.
// TODO: заявка приходит из resolver, а вкладки открываются по адресу.
@Component({
  selector: 'issue-page',
  imports: [CommentsTab, DescriptionTab],
  template: `
    @if (issue(); as current) {
      <h1>{{ current.title }}</h1>
      <description-tab [issue]="current" />
      <comments-tab [issue]="current" />
    }
  `,
})
export class IssuePage {
  readonly id = input.required<string>();
  protected readonly issue = computed(() => ISSUES.find(issue => issue.id === this.id()));
}
