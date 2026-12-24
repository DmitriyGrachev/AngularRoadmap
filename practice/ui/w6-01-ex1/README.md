# Каркас приложения

Урок w6-01. Редактируйте `app.ts`, `app-header.ts`, `issue-summary.ts`, `issue-summary.html`. Данные лежат в `issues.ts`.

```powershell
npm.cmd run practice:ui -- w6-01
```

Откройте `http://127.0.0.1:4306`: сверху разобранный пример, снизу ваше приложение. После сохранения файла страница обновляется сама.

1. **`AppHeader`** — `<header>`, в нём `<h1>` из поля `title` («Заявки») и абзац «Команда: Поддержка», где название команды берётся из поля `team`.
2. **`IssueSummary`** — разметка в `issue-summary.html`, подключённая через `templateUrl`:
   - `<h2>Сводка</h2>`;
   - `<p class="total">Всего заявок: 4</p>`;
   - `<p class="open">Открытых: 2, это 50%</p>`.

   Числа считаются из `ISSUES`, а не написаны в разметке.
3. **`App`** — шапка над `<main>`, сводка внутри `<main>`.

```powershell
npm.cmd run learn -- check w6-01-ex1
```

Исходный вариант — в `starter/`.
