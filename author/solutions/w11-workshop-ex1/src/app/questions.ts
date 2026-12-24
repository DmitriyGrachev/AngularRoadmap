import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Questions {
  leave(): boolean {
    return confirm('Изменения не сохранены. Уйти со страницы?');
  }
}
