# Панель и список с чужой разметкой

Урок w7-01. Редактируйте `app-panel.ts` и `data-list.ts`.

```powershell
npm.cmd run practice:ui -- w7-01
```

## `AppPanel` — `<app-panel>`

```html
<app-panel [(collapsed)]="hidden">
  <h2 panel-title>Заявки</h2>
  <button panel-actions type="button">Очистить</button>
  Любое содержимое
</app-panel>
```

- `<header>`: место для `[panel-title]`, место для `[panel-actions]`, своя кнопка `.toggle`.
- Если заголовка нет, показывается запасной `<h2>Без названия</h2>`.
- Остальное содержимое — внутри `<div class="panel-body">`.
- `collapsed` — двусторонняя связь, по умолчанию `false`. Свёрнутая панель не содержит `.panel-body`. На кнопке «Свернуть» или «Развернуть», `aria-expanded` равен `true` или `false`.

## `DataList<T>` — `<data-list>`

```html
<data-list [items]="people">
  <ng-template #row let-person let-index="index">{{ index + 1 }}. {{ person.name }}</ng-template>
  <ng-template #empty>Никого нет</ng-template>
</data-list>
```

- Каждый элемент — в `li`, внутри которого шаблон `#row`. Элемент передаётся как `$implicit`, номер с нуля — как `index`.
- Без элементов вместо `ul` виден шаблон `#empty`. Если его не передали — `<p class="empty">Пусто</p>`.

```powershell
npm.cmd run learn -- check w7-01-ex1
```

Исходный вариант — в `starter/`.
