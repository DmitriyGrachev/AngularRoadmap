# Значения и сравнение

Урок w2-01. Редактируйте только `solution.mjs`.

| Функция | Что возвращает |
| --- | --- |
| `describe(value)` | `'null'`, `'NaN'`, `'array'`, иначе результат `typeof` |
| `pageLabel(page, total)` | `Страница 1 из 4` для `(0, 4)`; без `total` — `Страница 1`; при `total === 0` — `Нет страниц` |
| `toCount(text)` | целое неотрицательное число или `null`: `' 7 '` → `7`, `'0'` → `0`; `''`, `'12a'`, `'-1'`, `'1.5'` → `null` |
| `pageSize(settings)` | `settings.pageSize`, включая `0`; если настроек или поля нет — `20` |
| `isSameIssue(first, second)` | `true` для `{ id: 12 }` и `{ id: '12' }`; `false`, если заявки или её `id` нет |

`page` считается с нуля, как в Spring `Pageable`.

```powershell
npm.cmd run learn -- check w2-01-ex1
```

Всё, что вы выведете через `console.log`, появится над результатами проверки. Примеры к уроку: `node practice/foundations/w2-01-ex1/examples.mjs`. Исходный вариант — в `starter/`.
