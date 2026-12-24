import { registerLocaleData } from '@angular/common';
import localeRu from '@angular/common/locales/ru';
import { type ApplicationConfig, LOCALE_ID } from '@angular/core';
import { provideRouter, withComponentInputBinding, withRouterConfig } from '@angular/router';
import { routes } from './app.routes';

registerLocaleData(localeRu);

export const appConfig: ApplicationConfig = {
  providers: [
    // computed: «Назад» → «остаться» → «Назад» ведёт на прошлую страницу, а не через одну.
    provideRouter(routes, withComponentInputBinding(), withRouterConfig({ canceledNavigationResolution: 'computed' })),
    { provide: LOCALE_ID, useValue: 'ru' },
  ],
};
