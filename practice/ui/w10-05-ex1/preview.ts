// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w10-05, рядом — npm.cmd run practice:api
import { HttpClient, provideHttpClient } from '@angular/common/http';
import { type ApplicationConfig, Component, ElementRef, inject, provideAppInitializer, signal } from '@angular/core';
import { catchError, map, of } from 'rxjs';
import { FileLook } from './example';
import { FileList, ReportButton } from './file-list';
import { UploadFile } from './upload-file';

/** Чтобы работать с файлами, нужно войти. Здесь это происходит само при открытии страницы. */
const enter = (login: 'olga' | 'ivan') => inject(HttpClient).post<{ name: string }>('/api/session', { login, password: `${login}123` });

export const config: ApplicationConfig = {
  providers: [provideHttpClient(), provideAppInitializer(() => enter('olga').pipe(catchError(() => of(null))))],
};

@Component({
  selector: 'lesson-preview',
  imports: [FileList, FileLook, ReportButton, UploadFile],
  template: `
    <section class="preview">
      <h2>Отправить файл</h2>
      <upload-file (uploaded)="last.set($event.name); list.reload()" />
      @if (last()) { <p class="last">Сохранён файл «{{ last() }}»</p> }
      <p class="samples">Нет подходящего файла?
        <button type="button" (click)="pick('архив.zip', 1)">1 МБ</button>
        <button type="button" (click)="pick('снимки.zip', 4)">4 МБ</button>
        <button type="button" (click)="pick('видео.mp4', 6)">6 МБ</button>
        <button type="button" (click)="pick('пустой.txt', 0)">Пустой</button>
      </p>
    </section>
    <section class="preview"><h2>Файлы на сервере</h2><file-list #list /></section>
    <section class="preview">
      <h2>Отчёт</h2>
      <report-button />
      <p class="samples">Сейчас вошёл: {{ who() }}. <button type="button" (click)="change('olga')">Ольга</button> <button type="button" (click)="change('ivan')">Иван</button></p>
    </section>
    <section class="preview"><h2>Разобранный пример: файл до отправки</h2><file-look /></section>
  `,
})
export class Preview {
  protected readonly last = signal('');
  protected readonly who = signal('Ольга, администратор');
  private readonly http = inject(HttpClient);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);

  protected change(login: 'olga' | 'ivan'): void {
    this.http.post('/api/session', { login, password: `${login}123` }).pipe(map(() => login)).subscribe({
      next: () => this.who.set(login === 'olga' ? 'Ольга, администратор' : 'Иван, сотрудник'),
      error: () => this.who.set('никто: сервер не ответил'),
    });
  }

  /** Кладёт в поле готовый файл, как будто его выбрал человек. */
  protected pick(name: string, megabytes: number): void {
    const picker = this.host.nativeElement.querySelector<HTMLInputElement>('upload-file input');
    if (!picker) return;
    const transfer = new DataTransfer();
    transfer.items.add(new File([new Uint8Array(megabytes * 1024 * 1024)], name));
    picker.files = transfer.files;
    picker.dispatchEvent(new Event('change', { bubbles: true }));
  }
}
