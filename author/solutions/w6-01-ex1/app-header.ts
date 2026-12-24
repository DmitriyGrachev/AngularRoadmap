import { Component } from '@angular/core';

@Component({
  selector: 'app-header',
  template: `
    <header>
      <h1>{{ title }}</h1>
      <p>Команда: {{ team }}</p>
    </header>
  `,
})
export class AppHeader {
  readonly title = 'Заявки';
  readonly team = 'Поддержка';
}
