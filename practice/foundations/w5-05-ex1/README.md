# Проверка внешних данных

Урок w5-05. Редактируйте только `solution.ts`. Модели и класс `DataError` готовы.

1. **`parseIssue(value, path = 'ответ')`** возвращает новую заявку только с полями модели или бросает `DataError`.
   - `id`, `title` — строки; `status` — один из трёх; `assignee` — строка или `null`, но поле обязательно.
   - `dueDate` — строка. Если поля нет, его нет и в результате.
   - Неизвестные поля отбрасываются.
2. **`parsePage(value, parseItem, path = 'ответ')`** возвращает `{ items, total }`.
   - `items` — массив, `total` — целое число от нуля.
   - Каждый элемент разбирает `parseItem(value, path)`. Одна неверная заявка отвергает всю страницу.

`path` называет место ошибки: `ответ`, `ответ.title`, `ответ.items[2].status`.

`any`, `as` и `!` не нужны: проверка их найдёт.

```powershell
npx.cmd tsc -p practice/foundations/w5-05-ex1
npm.cmd run learn -- check w5-05-ex1
```

Примеры к уроку: `node practice/foundations/w5-05-ex1/examples.ts`. Исходный вариант — в `starter/`.
