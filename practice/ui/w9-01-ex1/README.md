# Договор с сервером заявок

Урок w9-01. Редактируйте `issue-api.ts` и `explain.ts`. Типы в `models.ts` готовы.

Нужны два терминала:

```powershell
npm.cmd run practice:api
```

```powershell
npm.cmd run practice:ui -- w9-01
```

## IssueApi

Каждый метод возвращает `Observable` и сам не подписывается.

| Метод | Запрос |
| --- | --- |
| `list(query)` | `GET /api/issues`. Всегда `page` и `size=10`. `status`, `priority`, `q` — только если заданы. Крайние пробелы в `q` не отправляются |
| `get(id)` | `GET /api/issues/ISS-001`. Любые знаки в `id` остаются частью номера: для `a/b` адрес заканчивается на `a%2Fb` |
| `create(issue)` | `POST /api/issues`, тело — объект `issue` |
| `changeStatus(id, status)` | `PATCH /api/issues/ISS-001`, в теле только `{ status }` |

## explain(error)

| Что случилось | Текст |
| --- | --- |
| ответа нет, статус 0 | `Нет связи с сервером.` |
| в теле ответа есть строка `message` | этот текст |
| другой ответ с ошибкой | `Сервер ответил ошибкой 502.` |
| не ошибка HTTP | `Непредвиденная ошибка. Обновите страницу.` |

`any` и `as` не нужны.

```powershell
npm.cmd run learn -- check w9-01-ex1
```

Исходный вариант — в `starter/`.
