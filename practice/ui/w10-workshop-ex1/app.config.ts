import { provideHttpClient } from '@angular/common/http';
import type { ApplicationConfig } from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './routes';

export const config: ApplicationConfig = {
  providers: [provideRouter(routes), provideHttpClient()], // TODO: четыре перехватчика недели и параметры адреса для LoginPage
};
