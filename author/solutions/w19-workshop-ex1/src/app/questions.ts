import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Questions {
  leave(): boolean {
    return confirm('Изменения не сохранены. Уйти со страницы?');
  }

  remove(id: string): boolean {
    return confirm(`Удалить заявку ${id}? Вернуть её будет нельзя.`);
  }

  removeComment(text: string): boolean {
    const start = text.length > 40 ? `${text.slice(0, 40)}…` : text;
    return confirm(`Удалить комментарий «${start}»? Вернуть его будет нельзя.`);
  }
}
