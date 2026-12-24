import { Component, output } from '@angular/core';
import { type IssueDraft, PRIORITIES } from './models';

@Component({
  selector: 'issue-form',
  // TODO: свяжите поля с моделью формы
  template: `
    <form>
      <label for="title">Название</label>
      <input id="title" />

      <label for="description">Описание</label>
      <textarea id="description" rows="4"></textarea>
      <p class="count">0 из 2000</p>

      <label for="priority">Срочность</label>
      <select id="priority"></select>

      <label class="check"><input id="another" type="checkbox" /> Создать ещё одну</label>

      <p class="unsaved">Есть несохранённые изменения</p>
      <div class="actions">
        <button type="submit">Создать</button>
        <button type="button" class="clear">Очистить</button>
      </div>
    </form>
  `,
})
export class IssueForm {
  readonly saved = output<IssueDraft>();
  protected readonly priorities = PRIORITIES;

  /** Заполняет переданные поля. Это сделал код, а не человек. */
  fill(draft: Partial<IssueDraft>): void {
    // TODO
  }
}
