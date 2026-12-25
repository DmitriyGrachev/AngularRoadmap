// Готовый файл: то, что вы делаете мышью на пульте сервера.
import { type APIRequestContext, expect } from '@playwright/test';

async function press(request: APIRequestContext, action: string, form?: Record<string, string>): Promise<void> {
  const answer = await request.post(`/panel/${action}`, { form, maxRedirects: 0 });
  expect(answer.status(), 'Пульт не ответил. Сервер запущен?').toBeLessThan(400);
}

/** Начальные заявки и обычный режим. */
export const reset = (request: APIRequestContext) => press(request, 'reset');

/** Все сессии закончились: следующий запрос любой страницы получит 401. */
export const endSessions = (request: APIRequestContext) => press(request, 'expire');

/** Коллега меняет заявку ISS-032 или создаёт новую. */
export const colleague = (request: APIRequestContext, what: 'priority' | 'title' | 'step' | 'create') => press(request, 'colleague', { do: what });

/** LOST: сервер всё сделал, но ответ на запись не дошёл. */
export const mode = (request: APIRequestContext, name: 'NORMAL' | 'SLOW' | 'ERROR' | 'LOST') => press(request, 'mode', { mode: name });
