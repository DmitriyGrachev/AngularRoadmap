# Клиент заявок на fetch

Урок w4-02. Редактируйте только `solution.mjs`. Класс `ApiError` готов.

`createIssueApi(request)` возвращает объект с четырьмя методами. Каждый возвращает Promise с телом ответа.

| Метод | Запрос |
| --- | --- |
| `list({ status, q, page = 0, size = 10 }, { signal })` | `GET /api/issues?page=0&size=10…`; `status` и `q` — только если заданы, `q` без крайних пробелов |
| `get(id, { signal })` | `GET /api/issues/{id}` |
| `create(draft)` | `POST /api/issues`, тело — JSON |
| `change(id, patch)` | `PATCH /api/issues/{id}`, тело — JSON |

`id` в адресе кодируется через `encodeURIComponent`. У запросов с телом есть заголовок `Content-Type: application/json`.

Неудачи:

1. **Сервер ответил ошибкой** (404, 400, 500) — `ApiError` со `status`, сообщением и `fieldErrors` из тела.
2. **Тело ошибки не JSON** (например, страница прокси) — `ApiError` со `status` и текстом `Сервер ответил 502`.
3. **Соединения нет** — `ApiError` со `status` 0 и текстом `Нет связи с сервером`.
4. **Запрос отменили через `signal`** — исходная ошибка `AbortError` выходит без изменений.

```powershell
npm.cmd run learn -- check w4-02-ex1
```

Живая проверка с настоящим Java API: запустите в двух терминалах `npm.cmd run practice:web` и `npm.cmd run practice:api`, откройте [страницу](http://127.0.0.1:4301/foundations/w4-02-ex1/live.html).

Примеры к уроку: `node practice/foundations/w4-02-ex1/examples.mjs`. Исходный вариант — в `starter/`.
