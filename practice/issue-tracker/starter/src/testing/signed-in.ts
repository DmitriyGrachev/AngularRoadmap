// Готовый файл: тесты начинаются со входа. На вопрос «кто вошёл» он отвечает сам, остальные запросы видит тест.
import { HttpResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import type { EnvironmentProviders } from '@angular/core';
import { of } from 'rxjs';

export const OLGA = { login: 'olga', name: 'Ольга Климова', role: 'ADMIN' } as const;
export const IVAN = { login: 'ivan', name: 'Иван Серов', role: 'USER' } as const;

/** Ставьте перед provideHttpClientTesting(): [provideRouter(…), signedIn(), provideHttpClientTesting()]. */
export function signedIn(user: typeof OLGA | typeof IVAN = OLGA): EnvironmentProviders {
  return provideHttpClient(withInterceptors([
    (request, next) => request.method === 'GET' && request.url === '/api/session' ? of(new HttpResponse({ status: 200, body: user })) : next(request),
  ]));
}
