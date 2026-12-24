# Вход, сессия и права

Урок w10-04. Редактируйте `session.ts`, `guards.ts`, `session-expired.ts` и `login-page.ts`. Страницы, адреса и шапка готовы.

```powershell
npm.cmd run practice:api
```

```powershell
npm.cmd run practice:ui -- w10-04
```

Учётные записи: `olga` / `olga123` — администратор, `ivan` / `ivan123` — сотрудник.

| Что | Обещание |
| --- | --- |
| `Session.user()` | Кто вошёл, `null` — никто |
| `Session.isAdmin()` | У вошедшего роль `ADMIN` |
| `Session.restore()` | `GET /api/session`. Отдаёт человека или `null`. Сколько бы мест ни ждало, запрос один. Ответ `200` и ответ `401` запоминаются. При другом отказе отдаёт `null`, но следующий вызов спрашивает снова |
| `Session.signIn(login, password)` | `POST /api/session`. Запоминает вошедшего. Отказ достаётся вызывающему |
| `Session.signOut()` | `DELETE /api/session`. Забывает человека после ответа `204` или `401`. При другом отказе человек остаётся, а ошибка достаётся вызывающему |
| `signedIn` | Ждёт `restore()`. Вошедшего пускает, остальных ведёт на `/login?returnUrl=…` |
| `sessionExpired` | На `401` любого запроса, кроме `/api/session`: `expire()` и один переход на `/login?returnUrl=…&expired=true`. Ошибка доходит до того, кто спрашивал |
| `LoginPage` | Пока сервер отвечает, кнопка выключена. Отказ показывает `explain(error)`. После входа ведёт на `returnUrl`, если его нет — на `/` |

```powershell
npm.cmd run learn -- check w10-04-ex1
```

Исходный вариант — в `starter/`.
