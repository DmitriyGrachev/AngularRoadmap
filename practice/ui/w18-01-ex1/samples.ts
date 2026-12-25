// Готовый файл: что может прийти вместо ответа. Страница занятия показывает, как это понял ваш problemOf.
import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';

const answer = (status: number, error: unknown, code?: string) => new HttpErrorResponse({ status, error, url: '/api/issues', headers: new HttpHeaders(code ? { 'X-Request-Id': code } : {}) });

export const SAMPLES: readonly { readonly title: string; readonly error: unknown }[] = [
  { title: 'Отказ по договору', error: answer(400, { type: 'urn:tracker:invalid', title: 'Bad Request', status: 400, detail: 'Проверьте поля.', errors: [{ field: 'title', message: 'Заявка с таким названием уже есть.' }] }, 'a1f0c2') },
  { title: 'Spring, пока Problems пуст', error: answer(500, { timestamp: '2026-11-02T08:15:30.120Z', status: 500, error: 'Internal Server Error', path: '/api/issues/ISS-777' }, 'b7730e') },
  { title: 'Исключение попало в detail', error: answer(500, { title: 'Internal Server Error', status: 500, detail: 'could not execute statement [insert into issues (…) values (?)]' }, 'c09d41') },
  { title: 'Страница прокси', error: answer(504, '<html><body><h1>504 Gateway Timeout</h1></body></html>') },
  { title: 'Пустое тело', error: answer(500, null) },
  { title: 'В теле другой статус', error: answer(409, { type: 'urn:tracker:conflict', status: 200, detail: 'Пока вы правили, это изменил кто-то другой.' }, 'd5512a') },
  { title: 'Новый type: сервер обновили, страницу ещё нет', error: answer(422, { type: 'urn:tracker:quota', status: 422, detail: 'На сегодня хватит: лимит заявок исчерпан.' }, 'e8f06b') },
  { title: 'Ответа нет', error: answer(0, new ProgressEvent('error')) },
  { title: 'Ошибка в нашем коде', error: new TypeError("Cannot read properties of undefined (reading 'id')") },
];
