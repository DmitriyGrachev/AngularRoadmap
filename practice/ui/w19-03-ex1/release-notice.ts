// Готовый файл: сообщения о новой версии и о странице, которая не открылась.
import { Component, inject } from '@angular/core';
import { NewRelease } from './new-release';

@Component({
  selector: 'release-notice',
  template: `
    <div role="status">
      @if (release.newer()) {
        <p class="newer">Вышла новая версия. Обновите страницу, когда будет удобно. <button type="button" class="update" (click)="release.update()">Обновить</button></p>
      }
    </div>
    <div role="alert">
      @if (release.trouble(); as trouble) {
        <p class="trouble">{{ trouble.text }} <button type="button" class="again" (click)="release.again()">Попробовать ещё раз</button></p>
      }
    </div>
  `,
  styles: 'p { margin: 0 0 12px; padding: 10px 14px; border-radius: 8px; background: #fff4d6; } .trouble { background: #fdeceb; } button { margin-left: 8px; }',
})
export class ReleaseNotice {
  protected readonly release = inject(NewRelease);
}
