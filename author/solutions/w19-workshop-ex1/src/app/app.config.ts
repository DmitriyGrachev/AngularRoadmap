import { registerLocaleData } from '@angular/common';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import localeRu from '@angular/common/locales/ru';
import { type ApplicationConfig, ErrorHandler, inject, LOCALE_ID, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding, withNavigationErrorHandler, withRouterConfig } from '@angular/router';
import { routes } from './app.routes';
import { CrashReports } from './crash-reports';
import { NewRelease } from './new-release';
import { resumeSession } from './resume';

registerLocaleData(localeRu);

export const appConfig: ApplicationConfig = {
  providers: [
    // Ошибки, которые не поймал никто: в таймерах, в Promise. Без этой строки ErrorHandler о них не узнает.
    provideBrowserGlobalErrorListeners(),
    { provide: ErrorHandler, useClass: CrashReports },
    provideRouter(
      routes,
      withComponentInputBinding(),
      // computed: «Назад» → «остаться» → «Назад» ведёт на прошлую страницу, а не через одну.
      withRouterConfig({ canceledNavigationResolution: 'computed' }),
      withNavigationErrorHandler(error => inject(NewRelease).navigationFailed(error)),
    ),
    provideHttpClient(withInterceptors([resumeSession])),
    { provide: LOCALE_ID, useValue: 'ru' },
  ],
};
