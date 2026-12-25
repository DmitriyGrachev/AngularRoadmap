// Готовый файл: приложение кассы. Запуск: npm.cmd run practice:ui -- w19-03 --release
import { provideHttpClient } from '@angular/common/http';
import { type ApplicationConfig, Component, ErrorHandler, inject, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, RouterLink, RouterLinkActive, RouterOutlet, withNavigationErrorHandler } from '@angular/router';
import { CrashReports } from './crash-reports';
import { NewRelease } from './new-release';
import { OrdersPage } from './orders-page';
import { releaseName } from './release-name';
import { ReleaseNotice } from './release-notice';

export const config: ApplicationConfig = {
  providers: [
    // Ошибки, которые не поймал никто: в таймерах, в Promise, в чужих библиотеках. Без этой строки ErrorHandler о них не узнает.
    provideBrowserGlobalErrorListeners(),
    { provide: ErrorHandler, useClass: CrashReports },
    provideHttpClient(),
    provideRouter([
      { path: '', component: OrdersPage, title: 'Касса' },
      { path: 'report', loadComponent: () => import('./report-page').then(({ ReportPage }) => ReportPage), title: 'Отчёт' },
    ], withNavigationErrorHandler(error => inject(NewRelease).navigationFailed(error))),
  ],
};

@Component({
  selector: 'lesson-preview',
  imports: [ReleaseNotice, RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <nav><a routerLink="/" routerLinkActive="here" [routerLinkActiveOptions]="{ exact: true }">Касса</a> <a class="to-report" routerLink="/report" routerLinkActive="here">Отчёт за день</a></nav>
    <section class="preview"><release-notice /><router-outlet /></section>
    <footer>Версия {{ release }}</footer>
  `,
  styles: 'nav { display: flex; gap: 20px; } .here { font-weight: 600; }',
})
export class Preview {
  protected readonly release = releaseName;
}
