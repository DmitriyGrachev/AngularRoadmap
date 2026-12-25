import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Questions {
  leave(): boolean {
    return confirm('Изменения не сохранены. Уйти со страницы?');
  }

  remove(id: string): boolean {
    return confirm(`Удалить заявку ${id}? Вернуть её будет нельзя.`);
  }
}
