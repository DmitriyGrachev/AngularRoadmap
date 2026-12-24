import { Component } from '@angular/core';
import { ISSUES } from './issues';

// Сейчас число посчитано один раз при запуске.
@Component({
  selector: 'open-counter',
  template: `<p class="open">Открыто: {{ count }}</p>`,
})
export class OpenCounter {
  protected readonly count = ISSUES.filter(issue => issue.status === 'OPEN').length;
}
