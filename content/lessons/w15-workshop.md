# Практикум: подборки — функция в своей папке

**Результат:** в трекере появляется целая функция, у которой одна дверь наружу и ни одной связи с заявками. Границу держит линтер, а не память. Нужны [store](/lessons/w15-01), [адрес как состояние](/lessons/w15-02), [настройки через DI](/lessons/w8-02) и трекер с [этапом 6](/lessons/w14-workshop).

## Ситуация и план времени

«Каждое утро я выставляю одни и те же фильтры: открытые, срочные, по названию. Дайте сохранить отбор под именем и открывать одним нажатием».

Функция небольшая. Но в `src/app` уже под сорок файлов в одном ряду, и каждый может взять что угодно у любого. Ещё несколько таких функций, и никто не скажет, что сломается, если переделать одну. Поэтому у задания две половины: подборки и граница вокруг них.

| Минуты | Что делаете |
| --- | --- |
| 25 | поручение, «Этап 7» в `README.md`, какие файлы изменятся |
| 30 | прогноз и разобранный ориентир |
| 30 | линтер: старые замечания |
| 45 | отбор строкой, правила имени, store |
| 70 | строка подборок на странице списка |
| 55 | страница `/views` по требованию |
| 20 | два правила границы |
| 55 | тесты |
| 30 | самостоятельно: удалить и вернуть |

## Прогноз и механизм

Ответьте письменно до кода:

1. Какие файлы трекера изменятся, чтобы функция появилась? Какие — чтобы её убрать?
2. Подборка может хранить объект `{ status, priority }` или строку `status=OPEN&priority=HIGH`. Что будет с каждой, когда в трекере появится новый фильтр?
3. Подборка записана как `status=OPEN&priority=HIGH`, а человек открыл `/issues?priority=HIGH&status=OPEN&page=2`. Отмечена ли она?
4. Удалённую подборку вернули. Что нужно было запомнить, кроме неё самой?

### Папка с одной дверью

Слово `export` в TypeScript открывает имя всем файлам, «только для своей папки» в языке нет. Поэтому договариваются: снаружи берут из файла `index.ts` и ниоткуда больше.

```ts
import { ViewsBar } from './views';               // дверь: views/index.ts
import { ViewsStore } from './views/views.store'; // окно
```

Через окно быстрее. Но с этого дня store нельзя переделать, не узнав, кто им пользуется. Дверь обещает несколько имён, всё остальное — внутреннее дело папки.

Второе направление важнее первого. Если подборки возьмут у трекера `IssueQuery`, получится круг: список знает подборки, подборки знают список. Проверить или перенести их можно только вместе. Выход: то, что папке нужно знать о приложении, приложение ей передаёт. Здесь это три вещи: чей отбор, под каким ключом хранить и как записать отбор строкой. Приходят они через `provideViews(…)`, как настройки маршрутов — через `provideRouter(…)`.

В Java первую границу держит доступ в пределах пакета и `module-info.java`, а правила вроде «пакет A не знает пакет B» проверяет ArchUnit. Здесь обе работы делает линтер.

### Границу сторожит линтер

Компилятор проверяет, сойдутся ли типы. Линтер — принято ли у вас так писать. Он только читает код и ничего не запускает. Правила лежат в `eslint.config.js`: это список записей, каждая говорит, к каким файлам относится и что в них требует.

Вот граница для чужой папки `likes`:

```js
{
  files: ['**/app/**/*.ts'],
  ignores: ['**/app/likes/**'],
  rules: {
    'no-restricted-imports': ['error', {
      patterns: [{ group: ['**/likes/*'], message: 'Берите из ./likes: файлы внутри папки могут измениться.' }],
    }],
  },
},
```

Образец `**/likes/*` — всё, что лежит в папке, но не сама папка. Образец с `!` в начале возвращает разрешение: `['../*', '!../texts']` значит «наружу нельзя никуда, кроме `../texts`».

Правило видит `import` и `export … from`, но не `import()` в маршрутах. И как любая проверка, оно ничего не стоит, пока вы не видели его красным: напишите запрещённый import, прочитайте отказ, уберите.

### Линтер приходит в готовый проект

Он найдёт и то, что написано полгода назад. Обычные находки:

| Правило | Что не так | Что делать |
| --- | --- | --- |
| `no-unused-vars` | имя объявлено и забыто | удалить |
| `no-explicit-any` | `any` отключил проверку типов | настоящий тип или `unknown` с проверкой |
| `label-has-associated-control` | подпись не связана с полем | поле внутрь `label` или `for` и `id` |
| `click-events-have-key-events` | `(click)` на `div` | кнопка |

Правило можно отключить в одной строке: `// eslint-disable-next-line имя-правила -- причина`. Без причины такой комментарий читается как «мне мешало».

### Страница, которую загружают по требованию

`loadComponent` вы знаете с [недели 8](/lessons/w8-04). Он работает, пока никто не взял страницу обычным `import`. Вот две сборки трекера. Во второй в `views/index.ts` дописали строку `export { ViewsPage } from './views-page'`:

```text
            Первая загрузка    Файл views-page
было        362.13 kB          3.38 kB
стало       365.33 kB          65 bytes
```

Ошибки нет, отдельный файл на месте. Только он пустой, а страница переехала в первую загрузку. Поэтому дверь отдаёт маршруты, внутри которых `import()`, а не саму страницу.

### Список, в котором ищут по номеру

`withEntities` из `@ngrx/signals/entities` добавляет в store список записей с полем `id`:

```ts ng render click=button
import { Component, inject } from '@angular/core';
import { getState, patchState, signalStore, withMethods } from '@ngrx/signals';
import { addEntity, removeEntity, updateEntity, withEntities } from '@ngrx/signals/entities';

interface Desk { id: string; owner: string }

export const Desks = signalStore(
  { providedIn: 'root' },
  withEntities<Desk>(),
  withMethods(store => ({
    move(): void {
      patchState(store, addEntity({ id: 'у окна', owner: 'Анна' }));
      patchState(store, addEntity({ id: 'у двери', owner: 'Иван' }));
      patchState(store, updateEntity({ id: 'у окна', changes: { owner: 'Ольга' } }));
      patchState(store, addEntity({ id: 'у окна', owner: 'Пётр' }));
      console.log(getState(store));
      patchState(store, removeEntity('у двери'));
      console.log(store.entities(), store.entityMap()['у окна'].owner);
    },
  })),
);

@Component({ selector: 'x-demo', template: '<button type="button" (click)="desks.move()">Пересадить</button>' })
export class Demo { protected readonly desks = inject(Desks); }
```

```text
{
  entityMap: {
    'у окна': { id: 'у окна', owner: 'Ольга' },
    'у двери': { id: 'у двери', owner: 'Иван' }
  },
  ids: [ 'у окна', 'у двери' ]
}
[ { id: 'у окна', owner: 'Ольга' } ] Ольга
```

Внутри словарь и порядок номеров, `entities()` собирает из них список. Найти запись по номеру можно без перебора. Обратите внимание на Петра: `addEntity` молча пропустил номер, который уже есть. Заменить запись — `setEntity`, заменить все — `setAllEntities`.

О прежнем месте удалённой записи такой store не помнит: `addEntity` ставит в конец. Это ваша забота.

## Разобранный ориентир: «Посоветовать»

Маленькая папка по тем же правилам. Чтобы пример запускался, она записана одним файлом.

```ts ng render url=/book click=button
import { Component, computed, inject, InjectionToken, input, makeEnvironmentProviders } from '@angular/core';
import type { Routes } from '@angular/router';
import { patchState, signalStore, withMethods } from '@ngrx/signals';
import { setEntity, withEntities } from '@ngrx/signals/entities';

// Папка likes. Что именно нравится людям, она не знает.
interface LikesConfig { readonly caption: (count: number) => string }
const LIKES_CONFIG = new InjectionToken<LikesConfig>('Настройки likes');

const LikesStore = signalStore(
  withEntities<{ id: string; count: number }>(),
  withMethods(store => ({
    count: (id: string) => store.entityMap()[id]?.count ?? 0,
    like(id: string): void { patchState(store, setEntity({ id, count: this.count(id) + 1 })); },
  })),
);

@Component({ selector: 'like-button', template: '<button type="button" (click)="store.like(of())">{{ caption() }}</button>' })
export class LikeButton {
  readonly of = input.required<string>();
  protected readonly store = inject(LikesStore);
  private readonly config = inject(LIKES_CONFIG);
  protected readonly caption = computed(() => this.config.caption(this.store.count(this.of())));
}

const provideLikes = (config: LikesConfig) =>
  makeEnvironmentProviders([{ provide: LIKES_CONFIG, useValue: config }, LikesStore]);

// Приложение. Из папки ему нужны только provideLikes и LikeButton.
@Component({ selector: 'x-book', imports: [LikeButton], template: '<h1>Вишнёвый сад</h1><like-button of="book-7" />' })
export class Book {}

export const routes: Routes = [{
  path: '',
  providers: [provideLikes({ caption: count => count ? `Советуют: ${count}` : 'Посоветовать' })],
  children: [{ path: 'book', component: Book }],
}];

@Component({ selector: 'x-demo', template: '' })
export class Demo {}
```

```html
<router-outlet></router-outlet><x-book><h1>Вишнёвый сад</h1><like-button of="book-7"><button type="button">Советуют: 1</button></like-button></x-book>
```

Маршрут без пути ничего не показывает сам. Он нужен ради `providers`: все страницы под ним получают один и тот же `LikesStore`.

Добавьте страницу `/film` вторым ребёнком, с тем же номером `book-7`. Что покажет её кнопка после нажатия на странице книги? А если у `/film` будет собственный маршрут с собственным `provideLikes`? Проверьте оба ответа.

## Практика в IDE

Упражнение `w15-workshop-ex1`, каталог `practice/issue-tracker`, договор — «Этап 7» в `README.md`.

1. Запустите `npm.cmd run practice:lint` и исправьте старые замечания. Отдельный коммит: к подборкам он не относится.
2. `describeQuery` — рядом с `readQuery`. Разбор и запись отбора живут в одном файле.
3. Папка `views` без экрана: что такое подборка, какие имена годятся, настройки, store. Номер даёт `crypto.randomUUID()`. Функция есть только на `https` и `localhost`, на внутреннем стенде по `http` её не будет.
4. `<views-bar />` на странице списка и маршрут-обёртка с `provideViews`.
5. Страница `/views`.
6. Два правила в `eslint.config.js`. Нарушьте каждое и увидьте отказ.

```powershell
npm.cmd run learn -- check w15-workshop-ex1
```

### Самостоятельное расширение

Удаление без вопроса и «Вернуть». Решите сами, что запомнить при удалении, где это хранить и какие действия делают предложение недействительным. Договор описывает только то, что видит человек.

### Тесты

`views/views.spec.ts`, не меньше шести. Представьте, что папку завтра перенесут в другое приложение: тесты должны переехать вместе с ней. Значит, маршруты, ключ и `describe` у них свои, а импорт один — `./index`.

```powershell
npm.cmd run practice:test -- --watch=false
```

### Пройдите сценарии

| Действие | Что должно быть |
| --- | --- |
| сохранить «открытые, срочные», обновить страницу | подборка на месте и отмечена |
| перейти на вторую страницу списка | отметка осталась |
| открыть `/views` с вкладкой Network | загрузился отдельный файл `views-page` |
| удалить подборку в другой вкладке | в этой она исчезла |
| в консоли: `localStorage.setItem('issue-views', '[{"id":1}]')`, обновить | подборок нет, страница работает |

<a id="criteria"></a>
## Критерии

- Проверка пройдена, линтер молчит, тесты трекера зелёные.
- Если удалить папку `views`, перестают собираться не больше трёх файлов трекера. Вы назвали их до того, как проверили.
- Вы показываете место, где решается, что две записи адреса — это один отбор.
- Вы видели, как срабатывает каждое из двух правил границы.
- Страница `/views` лежит в отдельном файле сборки, и он не пустой.

Отметьте для каждого пункта: самостоятельно, с подсказкой или нужна повторная попытка.

## Подсказки

<details><summary>1. Какая подборка сейчас открыта</summary><p>В &lt;views-bar /&gt; превратите queryParamMap маршрута в signal через toSignal с requireSync и пропустите через describe из настроек. Подборки записаны той же функцией, поэтому остаётся сравнить строки.</p></details>
<details><summary>2. Адрес для ссылки</summary><p>routerLink принимает готовый UrlTree. Его делает router.parseUrl из пути, знака вопроса и строки отбора. Удобное место — withComputed, где к каждой подборке добавлен адрес.</p></details>
<details><summary>3. Отказ при переименовании</summary><p>Данные не изменились, поэтому Angular не тронет поле, и в нём останется отвергнутое имя. Верните прежнее в поле сами, сразу после ответа store.</p></details>

## Проверка понимания

1. Человек удалил подборку, ушёл в список и вернулся. «Вернуть» всё ещё предлагают. Почему? Где хранить предложение, если так не нужно?
2. Линтер молчит, но в `views` написано `routerLink="/issues"`. Нарушена ли граница? Кто это заметит?
3. Почему `ViewsStore` нельзя объявить `providedIn: 'root'`?
4. В трекере появился фильтр «исполнитель». Что изменить, чтобы подборки его запоминали? Что будет с сохранёнными раньше?

Новая вариация: подборки должны быть видны и на другом компьютере, хранить их будет сервер. Какие файлы изменятся? Появится ли что-то новое в `ViewsConfig`? Что показать, пока подборки загружаются, и что — если сохранить не удалось?

## Источники

- [ESLint: no-restricted-imports](https://eslint.org/docs/latest/rules/no-restricted-imports) — образцы путей и исключения.
- [angular-eslint](https://github.com/angular-eslint/angular-eslint) — правила для компонентов и шаблонов.
- [NgRx: withEntities](https://ngrx.io/guide/signals/signal-store/entity-management) — все действия со списком.
- [Angular: маршруты](https://angular.dev/guide/routing/define-routes) — providers и вложенные маршруты.
