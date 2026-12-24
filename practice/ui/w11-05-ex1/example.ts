import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';

@Component({
  selector: 'profile-form',
  imports: [ReactiveFormsModule],
  template: `
    <form [formGroup]="form">
      <label>Имя <input formControlName="name" /></label>
      <label>Город <input formControlName="city" /></label>
    </form>
    <p>
      <button type="button" (click)="load()">Загрузить профиль</button>
      <button type="button" (click)="form.reset()">Отменить правки</button>
    </p>
    <p>dirty: <code class="dirty">{{ form.dirty }}</code>, отличается от загруженного: <code class="changed">{{ changed() }}</code></p>
  `,
})
export class ProfileForm {
  protected readonly form = inject(NonNullableFormBuilder).group({ name: '', city: '' });
  protected readonly loaded = signal({ name: '', city: '' });

  protected load(): void {
    // Так отвечает медленный сервер.
    setTimeout(() => {
      this.loaded.set({ name: 'Ольга Климова', city: 'Казань' });
      this.form.patchValue(this.loaded());
    }, 2000);
  }

  protected changed(): boolean {
    const { name, city } = this.form.getRawValue();
    return name !== this.loaded().name || city !== this.loaded().city;
  }
}
