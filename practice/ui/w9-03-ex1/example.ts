import { HttpClient } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of, startWith, Subject, switchMap } from 'rxjs';

/** Свободно ли название новой заявки. Весь путь от нажатия до текста — один поток. */
@Component({
  selector: 'title-example',
  template: `
    <label>Название <input #title value="Фильтр забывает выбор" /></label>
    <button type="button" (click)="check$.next(title.value)">Проверить</button>
    <p role="status">{{ message() }}</p>
  `,
})
export class TitleExample {
  private readonly http = inject(HttpClient);

  protected readonly check$ = new Subject<string>();
  protected readonly message = toSignal(
    this.check$.pipe(
      switchMap(title => this.http.get<{ taken: boolean }>('/api/titles', { params: { title } }).pipe(
        map(answer => answer.taken ? 'Такая заявка уже есть.' : 'Название свободно.'),
        startWith('Проверяем…'),
        catchError(() => of('Проверить не удалось. Попробуйте ещё раз.')),
      )),
    ),
    { initialValue: 'Введите название и нажмите кнопку.' },
  );
}
