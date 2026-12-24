# Три директивы

Урок w7-03. Редактируйте `confirm-click.ts`, `click-outside.ts`, `has-role.ts`.

```powershell
npm.cmd run practice:ui -- w7-03
```

## `[confirmClick]`

```html
<button type="button" confirmClick="Закрыть заявку?" (confirmed)="close()">Закрыть</button>
<button type="button" confirmClick (confirmed)="remove()">Удалить</button>
```

- Нажатие вызывает браузерный `confirm(вопрос)`.
- Согласие отправляет `confirmed`, отказ — ничего.
- Без вопроса спрашивает «Вы уверены?».

## `(clickOutside)`

```html
<div (clickOutside)="opened.set(false)">…</div>
```

- Событие приходит, когда нажали вне элемента.
- Нажатие по самому элементу и по всему, что внутри, не считается.
- После удаления элемента событий нет.

## `*hasRole`

```html
<button *hasRole="'ADMIN'; else denied" type="button">Удалить</button>
<ng-template #denied>Удаляет только администратор</ng-template>
```

- Элемент существует, пока `currentRole()` из `session.ts` равна нужной роли.
- Иначе показывается образец из `else`, если он есть.
- Смена роли сразу меняет страницу.

Скрытая кнопка — удобство, а не защита: права проверяет сервер.

```powershell
npm.cmd run learn -- check w7-03-ex1
```

Исходный вариант — в `starter/`.
