# Обёртка над чужой библиотекой

Урок w7-02. Редактируйте `chart-view.ts`. Библиотека `mini-chart.ts` считается чужой: её читают, но не меняют.

```powershell
npm.cmd run practice:ui -- w7-02
```

## Что умеет библиотека

```ts
const chart = init(element);          // создать внутри элемента
chart.setOption({ xAxis: { data: ['Пн', 'Вт'] }, series: [{ type: 'bar', data: [4, 7] }] });
chart.on('click', params => params.dataIndex);
chart.resize();                       // ширина элемента изменилась
chart.dispose();                      // освободить элемент и подписки
```

## `ChartView` — `<chart-view>`

- Входы `points` и `label`, событие `picked` уже объявлены.
- В шаблоне один элемент `<div class="chart" role="img">` с `aria-label` из `label`. Текста «TODO» нет.
- График создаётся один раз, когда элемент уже на странице.
- Новые `points` попадают в тот же график через `setOption`.
- Нажатие на столбец отправляет `picked` с точкой из текущих `points`.
- За шириной элемента следит `ResizeObserver` и вызывает `resize()`.
- Когда компонент удаляют, наблюдатель остановлен (`disconnect`), а график освобождён (`dispose`). Счётчик «неосвобождённых графиков» на странице возвращается к нулю.

```powershell
npm.cmd run learn -- check w7-02-ex1
```

Исходный вариант — в `starter/`.
