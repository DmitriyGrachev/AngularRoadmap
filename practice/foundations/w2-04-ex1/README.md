# Порядок, группы, индексы

Урок w2-04. Редактируйте только `solution.mjs`. Заявка: `{ id, title, status, priority, assignee }`; `assignee` — имя, `null` или отсутствует.

| Функция | Что возвращает |
| --- | --- |
| `sortByPriority(issues)` | новый массив: `HIGH`, `MEDIUM`, `LOW`, внутри — по теме в русском алфавитном порядке |
| `groupByStatus(issues)` | объект с ключами `OPEN`, `IN_PROGRESS`, `DONE`; пустая группа — `[]` |
| `indexById(issues)` | `Map`, где ключ — `id`, значение — сама заявка |
| `assignees(issues)` | имена без повторов по алфавиту |
| `workload(issues)` | `[{ name, open }]` — число незакрытых заявок; сначала больше, при равенстве по имени |
| `cardLine(issue)` | `ISS-1 · Тема · Анна` или `… · без исполнителя` |

Исходный массив и заявки не меняются ни в одной функции.

```powershell
npm.cmd run learn -- check w2-04-ex1
```

Примеры к уроку: `node practice/foundations/w2-04-ex1/examples.mjs`. Исходный вариант — в `starter/`.
