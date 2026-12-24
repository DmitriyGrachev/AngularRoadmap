// Готовый файл: вопросы человеку. В проверке вместо окна браузера отвечает подменённый сервис.
import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Questions {
  leave(): boolean {
    return confirm('Набранное не сохранено. Закрыть окно?');
  }
}
