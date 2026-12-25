import { Component, inject } from '@angular/core';
import { NewRelease } from './new-release';

/** Вышла новая версия, или страница не открылась. */
@Component({
  selector: 'app-release-notice',
  template: `
    <div role="status">
      @if (release.newer()) {
        <p class="newer">Вышла новая версия. Обновите страницу, когда будет удобно. <button type="button" class="secondary update" (click)="release.update()">Обновить</button></p>
      }
    </div>
    <div role="alert">
      @if (release.trouble(); as trouble) {
        <p class="trouble">{{ trouble.text }} <button type="button" class="secondary again" (click)="release.again()">Попробовать ещё раз</button></p>
      }
    </div>
  `,
})
export class ReleaseNotice {
  protected readonly release = inject(NewRelease);
}
