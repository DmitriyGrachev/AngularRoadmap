import { registerLocaleData } from '@angular/common';
import localeRu from '@angular/common/locales/ru';
import { type ApplicationConfig, LOCALE_ID } from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';

registerLocaleData(localeRu);

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    { provide: LOCALE_ID, useValue: 'ru' },
  ],
};
