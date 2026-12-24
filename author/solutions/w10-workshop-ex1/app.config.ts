import { provideHttpClient, withInterceptors } from '@angular/common/http';
import type { ApplicationConfig } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { trackBusy } from './parts/busy';
import { requestId } from './parts/request-id';
import { retryReads } from './parts/retry-reads';
import { sessionExpired } from './parts/session-expired';
import { routes } from './routes';

export const config: ApplicationConfig = {
  providers: [
    provideRouter(routes, withComponentInputBinding()),
    // Повтор последний: полоса и номер видят три попытки как один запрос.
    provideHttpClient(withInterceptors([trackBusy, sessionExpired, requestId, retryReads])),
  ],
};
