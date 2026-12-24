// Готовый файл: страница с текстом, который жалко потерять.
import { Component, computed, signal } from '@angular/core';

@Component({
  selector: 'profile-page',
  template: `
    <h1>Профиль</h1>
    <p><label>О себе<br /><textarea #field rows="3" cols="40" [value]="draft()" (input)="draft.set(field.value)"></textarea></label></p>
    <button type="button" class="save" [disabled]="!hasChanges()" (click)="saved.set(draft())">Сохранить</button>
  `,
})
export class ProfilePage {
  protected readonly saved = signal('Работаю в поддержке');
  protected readonly draft = signal('Работаю в поддержке');
  readonly hasChanges = computed(() => this.draft() !== this.saved());
}
