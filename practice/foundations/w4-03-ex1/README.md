# Несколько запросов сразу

Урок w4-03. Редактируйте только `solution.mjs`.

1. **`loadDashboard(sources)`** вызывает `sources.user()`, `sources.issues()` и `sources.news()` одновременно и возвращает `{ user, issues, news, warnings }`.
   - Отказ `user` или `issues` отклоняет результат с той же ошибкой.
   - Отказ `news` страницу не роняет: `news` — пустой массив, `warnings` — `['news']`. Без отказа `warnings` пуст.
2. **`closeAll(ids, close)`** вызывает `close(id)` строго по одной и ждёт все. Отказ одной не останавливает остальные. Возвращает `{ done: ['1'], failed: [{ id: '2', message: '…' }] }` в порядке `ids`.
3. **`createSearch({ search, show, delay })`** возвращает `{ input, stop }`.
   - `search(text, { signal })` вызывается один раз, когда после последнего `input` прошло `delay` мс.
   - Перед запросом — `show({ kind: 'loading' })`, затем `ready` с `items` или `error` с `message`.
   - Новый `input` отменяет прежний запрос через `signal`. Устаревший ответ или ошибка не показываются, даже если `search` не умеет отменяться.
   - `stop()` отменяет и ожидание, и запрос. После него `show` не вызывается.

```powershell
npm.cmd run learn -- check w4-03-ex1
```

Примеры к уроку: `node practice/foundations/w4-03-ex1/examples.mjs`. Исходный вариант — в `starter/`.
