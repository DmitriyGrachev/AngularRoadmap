# Строка заявки: слова, даты, стили

Урок w7-04. Редактируйте `plural-pipe.ts`, `time-ago-pipe.ts`, `issue-line.ts`, `issue-line.scss`.

```powershell
npm.cmd run practice:ui -- w7-04
```

Русский язык для дат и чисел уже включён в `preview.ts`: `registerLocaleData(localeRu)` и `LOCALE_ID`.

## `plural`

`{{ 5 | plural:'заявка':'заявки':'заявок' }}` → «5 заявок». Формы: 1 заявка, 2 заявки, 5 заявок, 21 заявка, 11 заявок. Правила знает `Intl.PluralRules('ru')`.

## `timeAgo`

`{{ createdAt | timeAgo:now() }}`, оба значения — момент времени: строка из API и миллисекунды.

- Меньше минуты или время «из будущего» — «только что».
- Меньше часа — «5 минут назад», меньше суток — «3 часа назад». Неполные единицы отбрасываются. Текст составит `Intl.RelativeTimeFormat('ru')`.
- Раньше — дата «24.12.2026».

## `<issue-line>`

- `<time>` с результатом `timeAgo`. В `title` полная дата: «24 декабря 2026, 13:05» (`date:'d MMMM y, HH:mm'`).
- `.comments` — «3 комментария».
- `.hours` — «7,3 ч»: ровно один знак после запятой (`number:'1.1-1'`).
- У самого `<issue-line>` класс `urgent`, если заявка срочная.

## Стили в `issue-line.scss`

- `<issue-line>` — блок (`display: block`), а не строка.
- Срочная заявка выделена рамкой слева.
- Цвет заголовка — `var(--line-accent, #1f7a5a)`. На странице есть тёмный блок, который задаёт свою `--line-accent`.
- Без `::ng-deep` и `ViewEncapsulation.None`.

```powershell
npm.cmd run learn -- check w7-04-ex1
```

Исходный вариант — в `starter/`.
