# Практикум: таблица, вкладки, меню

Урок w7-workshop. Пишете `data-table.ts`, `tab-group.ts`, `menu-button.ts`, `issue-screen.ts`. Готовы данные, стили, метки образцов (`markers.ts`) и директива `click-outside.ts`.

```powershell
npm.cmd run practice:ui -- w7-workshop
```

## `<data-table>`

```html
<data-table [rows]="people" [columns]="columns">
  <ng-template cellFor="actions" let-person><button type="button">Письмо для {{ person.name }}</button></ng-template>
</data-table>
```

- Колонка описана типом `Column<T>`. Порядок колонок — порядок массива.
- Ячейка показывает образец `cellFor` с ключом этой колонки, а без него — `value(row)`.
- Колонка с `value` сортируется: в `th` кнопка с заголовком. Нажатия перебирают порядок: по возрастанию, по убыванию, исходный.
- `aria-sort` у такой `th` равен `ascending`, `descending` или `none`. У колонки без `value` его нет.
- Числа сравниваются как числа, строки — по правилам русского языка. Массив `rows` не меняется.
- Без строк — `<td class="empty">Нет данных</td>` на все колонки.

## `<tab-group>`

```html
<tab-group label="Списки" [(selected)]="tab">
  <ng-template tab="Первая">…</ng-template>
  <ng-template tab="Вторая">…</ng-template>
</tab-group>
```

- `selected` — номер вкладки с нуля, двусторонняя связь, по умолчанию 0.
- `role="tablist"` с `aria-label`, внутри кнопки `role="tab"` с `aria-selected`, ниже `role="tabpanel"`.
- На странице есть содержимое только выбранной вкладки.
- С клавиатуры в набор попадают один раз: у выбранной `tabindex` 0, у остальных −1. Стрелки влево и вправо ходят по кругу, Home и End — к краям. Выбор и фокус переходят вместе.

## `<menu-button>`

- Входы `label` и `items`, событие `picked` с `id` действия.
- Кнопка с `aria-haspopup="menu"` и `aria-expanded`. Открытое меню — `role="menu"` с кнопками `role="menuitem"`.
- При открытии фокус на первом доступном действии. Стрелки вверх и вниз ходят по кругу, пропуская выключенные.
- Выбор и Escape закрывают меню и возвращают фокус на кнопку. Нажатие снаружи просто закрывает.

## `<issue-screen>`

- Вкладки «Открытые · 3» и «Все · 5», на каждой таблица: «Тема», «Статус» (`открыта`, `закрыта`), «Часы», «Действия».
- Действия открытой заявки: «Закрыть» и выключенное «Удалить». Закрытой: «Открыть заново» и «Удалить».
- `.message` с `role="status"`: «ISS-001 закрыта», «ISS-002 открыта заново», «ISS-002 удалена».
- Состоянием `issues` владеет экран. Таблица, вкладки и меню о заявках не знают.

```powershell
npm.cmd run learn -- check w7-workshop-ex1
```

Исходный вариант — в `starter/`.
