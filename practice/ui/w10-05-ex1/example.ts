import { Component, effect, signal } from '@angular/core';

/** Файл виден странице до отправки: имя, тип, размер и содержимое. Сервер в этом не участвует. */
@Component({
  selector: 'file-look',
  template: `
    <input #picker type="file" aria-label="Файл для просмотра" (change)="look(picker.files?.[0])" />
    @if (file(); as file) {
      <p>{{ file.name }}: {{ file.type || 'тип неизвестен' }}, {{ file.size }} байт</p>
      @if (picture()) { <img [src]="picture()" [alt]="file.name" /> } @else { <pre>{{ start() }}</pre> }
    }
  `,
})
export class FileLook {
  protected readonly file = signal<File | undefined>(undefined);
  protected readonly start = signal('');
  protected readonly picture = signal('');

  constructor() {
    effect(onCleanup => {
      const file = this.file();
      if (!file?.type.startsWith('image/')) { this.picture.set(''); return; }
      const url = URL.createObjectURL(file);
      this.picture.set(url);
      // Выбрали другой файл или ушли со страницы: прежний адрес больше не нужен.
      onCleanup(() => URL.revokeObjectURL(url));
    });
  }

  protected async look(file: File | undefined): Promise<void> {
    this.start.set(file ? await file.slice(0, 300).text() : '');
    this.file.set(file);
  }
}
