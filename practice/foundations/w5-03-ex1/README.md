# Дженерики и производные типы

Урок w5-03. Редактируйте только `solution.ts`. Модель `Issue` готова, её не меняйте.

1. **`NewIssue`** и **`IssuePatch`** выводятся из `Issue`: `Pick`, `Omit`, `Partial`. Создание принимает тему, описание и срочность; изменение — любую часть из темы, статуса и срочности. Если в `Issue` поменяется тип поля, оба типа изменятся сами.
2. **`applyPatch(issue, patch)`** возвращает новую заявку. Поле, равное `undefined`, ничего не меняет.
3. **`pluck(items, key)`** — значения поля. Ключом может быть только имя поля, результат знает его тип: `pluck(issues, 'status')` — это `Status[]`.
4. **`groupBy(items, keyOf)`** — `Map` от ключа к списку. Порядок групп — по первому появлению.
5. **`replaceById(items, next)`** работает с любыми объектами, у которых есть `id: string`, и не теряет их тип.
6. **`createStore(initial)`** возвращает `Store<T>`: `get`, `set`, `update`, `subscribe`. Тип значения выводится из `initial`. Слушатель вызывается при каждом `set` и `update` с новым значением, при подписке — нет.

`any`, `as` и `!` не нужны.

```powershell
npx.cmd tsc -p practice/foundations/w5-03-ex1
npm.cmd run learn -- check w5-03-ex1
```

Примеры к уроку: `node practice/foundations/w5-03-ex1/examples.ts`. Исходный вариант — в `starter/`.
