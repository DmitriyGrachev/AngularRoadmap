# Сервер трекера на Spring Boot

Тот же API, что у учебного сервера: те же адреса, те же данные, тот же порт. Внутри — Spring Boot 4.2, JPA и H2. С ним трекер работает с недели 18.

Нужен JDK 21. Maven устанавливать не нужно: его один раз скачает обёртка `mvnw`.

```powershell
npm.cmd run practice:spring
```

Адрес — `http://127.0.0.1:8080`, остановка — Ctrl+C. `practice:api` перед этим остановите: порт общий. Можно запускать и из IntelliJ IDEA: откройте `practice/spring-api/pom.xml` как проект и запустите `TrackerApplication`.

База живёт в памяти: каждый запуск начинается с тех же 32 заявок.

**Пульт** — [http://127.0.0.1:8080/panel](http://127.0.0.1:8080/panel): медленные ответы, ошибка 500, потерянный ответ, действия коллеги, конец всех сессий, начальные данные.

## Что пишете вы

| Занятие | Файлы в `src/main/java/tracker` | Проверка |
| --- | --- | --- |
| w18-01 | `problems/Problems.java` | `ProblemsTest` |
| w18-02 | `issues/`: `Issue`, `IssueView`, `IssueChange`, `IssueService`, `IssueController`; `problems/`: `Problems`, новый `Conflict` | `VersionsTest` |
| w18-03 | `session/SecurityConfig.java`, `problems/Problems.java` | `SecurityTest` |
| w18-workshop | `plans/`: `Plan`, `PlanView`, `PlanChange`, `PlanService`, `PlanController`; `pages/Pages.java` | `PlansTest`, `PagesTest` |
| w19-03 | `pages/Pages.java`, `session/SecurityConfig.java`, новая папка `crashes/`: `Crash`, `CrashController` | `DeliveryTest` |

```powershell
npm.cmd run practice:spring -- test ProblemsTest
```

Без имени запускаются все проверки. Проверки будущих занятий при этом не пройдут, так и должно быть. Из IntelliJ те же классы запускаются как обычные тесты. Исходные файлы лежат в `starter/`, решение автора — в `author/spring-api`. Запустить готовый сервер автора, не трогая своих файлов: `npm.cmd run practice:spring -- demo`.

## Отказы (w18-01)

Тело — Problem Details, `Content-Type: application/problem+json`:

```json
{
  "type": "urn:tracker:invalid",
  "title": "Bad Request",
  "status": 400,
  "detail": "Проверьте поля.",
  "errors": [{ "field": "items[1].minutes", "message": "Шаг длиннее рабочего дня. Разбейте его на части." }]
}
```

| `type` | Статус | Когда |
| --- | --- | --- |
| `urn:tracker:invalid` | 400 | не прошли правила полей: из аннотаций (`MethodArgumentNotValidException`) или из сервиса (`InvalidFields`). `detail` — «Проверьте поля.», в `errors` все поля сразу |
| `urn:tracker:not-found` | 404 | `NotFound`, `detail` — текст исключения |

- `detail` и `message` под `urn:tracker:…` написаны для человека, страница показывает их как есть.
- Параметр адреса, который не удалось превратить в число или enum, — тоже поле, с текстом «Непонятное значение.». Собственный текст Spring называет наши классы, наружу ему нельзя.
- О неразборчивом JSON и других отказах самого Spring мы не договаривались: `type` у них нет, внутренностей разбора в ответе — тоже.
- Непредвиденное исключение: 500, `application/problem+json`, без текста исключения. Подробности — в журнал.

Готово заранее: `X-Request-Id`. Сервер берёт номер из запроса или придумывает сам, пишет его в каждую строку журнала и возвращает в заголовке ответа.

`POST /api/issues` понимает заголовок `Idempotency-Key`. Повтор с тем же ключом ничего не создаёт, в ответе — заявка, созданная в первый раз.

## Версии (w18-02)

- В заявке появляется `version`: число, которое растёт с каждой правкой.
- `PATCH /api/issues/ISS-032` без `version` — 400, поле `version`, текст «Пришлите версию, которую меняете.».
- Версия уже другая — 409, правка не записана:

```json
{ "type": "urn:tracker:conflict", "status": 409, "detail": "Пока вы правили, это изменил кто-то другой.", "current": { "id": "ISS-032", "version": 5 } }
```

`current` — заявка целиком, какой она стала. Две правки в один миг — тоже 409 у одной из них, а не 500.

## Вход и права (w18-03)

| Запрос | Кому можно |
| --- | --- |
| `GET`, `POST`, `DELETE /api/session` | всем |
| `DELETE /api/issues/ISS-032` | администратору |
| остальное в `/api/` | вошедшим |
| страница, скрипты, стили | всем |

- Всякая запись, включая вход, требует `X-XSRF-TOKEN` со значением cookie `XSRF-TOKEN`. Cookie приходит с первым же ответом.
- Отказы безопасности приходят в том же виде, что и остальные:

| `type` | Статус | `detail` |
| --- | --- | --- |
| `urn:tracker:unauthorized` | 401 | «Войдите, чтобы продолжить.», при неверном пароле — «Неверный логин или пароль.» |
| `urn:tracker:forbidden` | 403 | «Недостаточно прав.» |
| `urn:tracker:csrf` | 403 | «Страница устарела. Обновите её.» |

Люди: `olga` / `olga123` — администратор, `ivan` / `ivan123` — сотрудник.

## Версия плана (практикум)

`GET` и `PUT /api/issues/ISS-032/steps` — `{ "version": 3, "items": […] }`. Плана ещё нет — `"version": null`, и сохранить его с `null` можно только первый раз. Чужая версия — 409, в `current` весь нынешний план. Версия заявки от правок плана не меняется.

## Страницы (практикум)

Сборка трекера, если она есть, попадает в тот же jar:

```powershell
npx.cmd ng build issue-tracker
```

После этого `practice:spring` отдаёт и страницу, и API: `http://127.0.0.1:8080/issues`.

- Любой адрес без точки, которого нет среди файлов, — `index.html`: дальше разберётся маршрутизатор Angular.
- Файла с точкой в имени нет — 404. Неизвестный адрес в `/api/` — 404 в виде Problem Details, а не страница.

## Доставка (w19-03)

| Что отдаём | `Cache-Control` |
| --- | --- |
| файл с хешем в имени: `main-SZSBPD5R.js`, `styles-MCVG2OO5.css` | `max-age=31536000, public, immutable` |
| страницу по любому адресу и файлы без хеша | `no-cache` |
| файла нет | 404, и этот ответ надолго не запоминают |

Перед показом страницу сверяют по содержимому, а не по дате. После отката она старше той, что помнит браузер, и всё равно должна прийти. Подойдёт `ETag`.

`Content-Security-Policy` у страницы:

- по умолчанию и для скриптов — только `'self'`, без `'unsafe-inline'` и `'unsafe-eval'`;
- `style-src 'self' 'unsafe-inline'`: стили компонентов Angular вставляет в страницу сам;
- `img-src 'self' data:`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`.

`POST /api/crashes` — страница сообщает о своём сбое, ответ 204:

```json
{ "message": "TypeError: …", "stack": "…", "where": "/issues", "release": "SZSBPD5R" }
```

- Доступен всем, без входа и без метки: сбой бывает и на странице входа, а `navigator.sendBeacon` своих заголовков не добавляет.
- `message` обязателен, до 300 знаков, `stack` — до 4000, `where` — до 200, `release` — до 20. Иначе 400.
- В журнал попадает одна запись уровня WARN. Прислать текст мог кто угодно: перевод строки в нём не должен начинать новую запись журнала.
