# Практикум: слой данных на TypeScript

Урок w5-workshop. Пишете пять файлов: `model.ts`, `parser.ts`, `api.ts`, `issue-list.ts`, `issue-list.test.ts`. Файлы `live.ts` и `tsconfig.json` готовы. Ошибки в `live.ts` исчезнут, когда появится `IssueList`.

## 1. `model.ts`

| Имя | Содержание |
| --- | --- |
| `Status`, `Priority` | `OPEN`, `IN_PROGRESS`, `DONE`; `LOW`, `MEDIUM`, `HIGH` |
| `Issue` | строки `id`, `title`, `description`, `createdAt`; `status`; `priority` |
| `NewIssue` | `title`, `description`, `priority` |
| `IssuePatch` | любые из `title`, `status`, `priority` |
| `Page<T>` | `items`, `total` |
| `IssueQuery` | необязательные `status`, `q`, `page` |
| `ListState` | `idle`; `loading`; `ready` с `issues`, `total`; `failed` с `message` |

`NewIssue` и `IssuePatch` получите из `Issue`, а не переписывайте поля.

## 2. `parser.ts`

`DataError`, `parseIssue(value, path?)`, `parsePage(value, parseItem, path?)` — как в уроке w5-05, но для новой модели. Все поля заявки обязательны.

## 3. `api.ts`

Тип `Fetch` готов. `createIssueApi(request)` возвращает `IssueApi`:

- `list(query, signal?)` — `GET /api/issues`, параметры `page` (по умолчанию 0) и `size=10`, остальные — только если заданы;
- `create(draft)` — `POST /api/issues`; `change(id, patch)` — `PATCH /api/issues/{id}`; тело — JSON.

Каждый удачный ответ проходит через `parser.ts`. `ApiError(message, status)`: сообщение из поля `message` ответа, иначе `Сервер ответил 502`; обрыв связи — `Нет связи с сервером` и статус 0. Отмена (`AbortError`) и `DataError` выходят без изменений.

## 4. `issue-list.ts`

`new IssueList(api)`, где у `api` нужны только `list` и `change`:

- `state` — текущее состояние, снаружи только для чтения;
- `subscribe(listener)` сообщает каждое новое состояние и возвращает отписку;
- `load(query)`: `loading`, затем `ready` или `failed`. Наружу ошибку не бросает. Новая загрузка отменяет прежнюю, её опоздавший ответ ничего не меняет;
- `advance(id)`: `OPEN → IN_PROGRESS → DONE → OPEN`. Заявка заменяется ответом сервера. При отказе список прежний, а ошибка достаётся вызвавшему.

Переходы опишите таблицей `Record<Status, Status>`: новый статус тогда не забудется.

## 5. `issue-list.test.ts`

Не меньше четырёх тестов: удачная загрузка, отказ, опоздавший ответ, смена статуса. Проверка запускает их на верной и на трёх испорченных реализациях.

```powershell
node --test practice/foundations/w5-workshop-ex1/issue-list.test.ts
npx.cmd tsc -p practice/foundations/w5-workshop-ex1
npm.cmd run learn -- check w5-workshop-ex1
```

`any`, `as` и `!` не нужны ни в одном файле, кроме тестов.

## Живой сервер

В первом терминале запустите API, во втором — сценарий:

```powershell
npm.cmd run practice:api
```

```powershell
node practice/foundations/w5-workshop-ex1/live.ts
```

После запуска API ожидается такой вывод:

```text
loading
готово: ISS-026 OPEN, ISS-008 OPEN (всего 2)
меняем статус ISS-026
готово: ISS-026 IN_PROGRESS, ISS-008 OPEN (всего 2)
loading
ошибка: Неверный JSON или параметры запроса.
```

При втором запуске заявка ISS-026 уже в работе: данные живут, пока запущен API. Вернуть начальные можно кнопкой на пульте сервера `http://127.0.0.1:8080`. Исходный вариант файлов — в `starter/`.
