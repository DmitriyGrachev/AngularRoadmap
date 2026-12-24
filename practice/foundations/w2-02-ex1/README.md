# Функции, условия и циклы

Урок w2-02. Редактируйте только `solution.mjs`.

| Функция | Что возвращает |
| --- | --- |
| `dueStatus(daysLeft)` | `просрочена`, `сегодня`, `скоро` (1–3 дня) или `есть время` |
| `countWhere(issues, test)` | сколько заявок, для которых `test(issue)` вернула `true` |
| `pageNumbers(total, size = 10)` | номера страниц с нуля; для `0` заявок — `[]` |
| `joinTitles(separator, ...titles)` | непустые темы через разделитель; без тем — `''` |
| `firstFree(used)` | наименьшее целое от 1, которого нет в массиве |

Напишите циклы сами. Методы `filter`, `join` и `reduce` появятся в следующих уроках: тогда вы оцените, что именно они сокращают.

```powershell
npm.cmd run learn -- check w2-02-ex1
```

Примеры к уроку: `node practice/foundations/w2-02-ex1/examples.mjs`. Исходный вариант — в `starter/`.
