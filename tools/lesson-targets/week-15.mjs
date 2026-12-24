import { assertUiTypes } from '../type-check.mjs';
import { frozen, need, ok, same, unchanged } from './define.mjs';
import { component, service } from './render.mjs';

const people = (olga, ivan, anna) => ({ Ольга: olga, Иван: ivan, Анна: anna });
const who = store => Object.fromEntries(store.tasks().map(({ id, person }) => [id, person]));
/** The same promises for the learner's own class and for the store of the library. */
const plan = (prefix, name) => ({
  [`${prefix}-commands`]: async solution => {
    need(solution, name); const store = await service(solution[name], solution[name]), before = store.tasks();
    same([store.minutes(), store.refusal(), store.canUndo(), store.canRedo()], [people(60, 210, 0), '', false, false], 'Начальный план: минуты посчитаны по задачам, отказа нет, отменять нечего.');
    store.assign('t3', 'Анна'); same([who(store).t3, store.minutes()], ['Анна', people(60, 210, 30)], 'Задачу взяли: сумма минут изменилась сама.');
    same(before.find(task => task.id === 't3').person, null, 'Прежний массив задач не изменён: на нём держится отмена.');
    store.assign('t1', null); store.assign('t2', 'Ольга'); same([who(store).t1, store.minutes()], [null, people(120, 90, 30)], 'null освобождает задачу. Передача от Ивана Ольге меняет две суммы.');
  },
  [`${prefix}-limit`]: async solution => {
    const store = await service(solution[name], solution[name]), before = store.tasks();
    store.assign('t5', 'Иван'); same([store.refusal(), who(store).t5, store.minutes().Иван], ['Иван: свободно 30 мин, а нужно 90.', null, 210], 'У Ивана 210 минут из 240. Задача на 90 минут не назначена, причина названа.');
    ok(store.tasks() === before && !store.canUndo(), 'Отказ — не шаг: план прежний, отменять нечего.');
    store.assign('t3', 'Иван'); same([store.refusal(), store.minutes().Иван], ['', 240], 'Ровно 240 минут — можно. Удачная команда убирает прежний отказ.');
    store.assign('t5', 'Иван'); store.undo(); same([store.refusal(), store.minutes().Иван], ['', 210], 'Отмена тоже убирает отказ.');
  },
  [`${prefix}-history`]: async solution => {
    const store = await service(solution[name], solution[name]), at = () => [who(store).t3, who(store).t5, store.canUndo(), store.canRedo()];
    store.assign('t3', 'Анна'); store.assign('t5', 'Анна'); store.assign('t5', 'Анна'); store.assign('нет такой', 'Анна');
    store.undo(); same(at(), ['Анна', null, true, true], 'Отменён последний шаг. Повторное назначение того же человека и неизвестная задача шагами не были.');
    store.undo(); same(at(), [null, null, false, true], 'Отменены оба шага.'); store.undo(); same(at(), [null, null, false, true], 'Отменять больше нечего: ничего не происходит.');
    store.redo(); store.redo(); store.redo(); same(at(), ['Анна', 'Анна', true, false], 'Вернули оба шага, третий возврат ничего не делает.');
    store.undo(); store.assign('t6', 'Ольга'); same([at(), who(store).t6], [['Анна', null, true, false], 'Ольга'], 'Новое действие после отмены: вернуть отменённое уже нельзя.');
    for (let step = 0; step < 30; step++) store.assign('t3', step % 2 ? 'Анна' : null); let steps = 0; while (store.canUndo() && steps < 50) { store.undo(); steps++; }
    same(steps, 20, 'Назад помнятся последние двадцать шагов, а не вся смена.');
  },
});

export const week15 = {
  'w15-01-ex1': component({
    rules: solution => {
      need(solution, 'assign', 'minutesOf', 'TASKS'); const { assign, minutesOf, TASKS } = solution;
      same([minutesOf(TASKS), minutesOf([])], [people(60, 210, 0), people(0, 0, 0)], 'minutesOf: у каждого человека есть число, даже если задач нет.');
      const next = unchanged(tasks => assign(tasks, 't3', 'Анна'), structuredClone(TASKS), 'assign не меняет исходный план.');
      ok(Array.isArray(next) && next !== TASKS && next.find(task => task.id === 't3').person === 'Анна', 'assign возвращает новый план.');
      ok(assign(TASKS, 't2', 'Иван') === TASKS && assign(TASKS, 'нет такой', 'Анна') === TASKS && assign(TASKS, 't3', null) === TASKS, 'Менять нечего — assign возвращает тот же массив, а не копию: по нему видно, что шага не было.');
      same(assign(TASKS, 't6', 'Иван'), 'Иван: свободно 30 мин, а нужно 60.', 'Перегруз — строка с причиной.');
    },
    history: solution => {
      need(solution, 'start', 'change', 'undo', 'redo'); const { change, redo, start, undo } = solution;
      const first = frozen(start('а')), third = frozen(change(frozen(change(first, 'б')), 'в'));
      same(third, { past: ['а', 'б'], present: 'в', future: [] }, 'change складывает прежнее состояние в past.');
      const back = frozen(undo(third)); same([back, undo(frozen(undo(back)))], [{ past: ['а'], present: 'б', future: ['в'] }, { past: [], present: 'а', future: ['б', 'в'] }], 'undo переносит нынешнее состояние в future.');
      same([redo(back), change(back, 'г')], [third, { past: ['а', 'б'], present: 'г', future: [] }], 'redo возвращает, новое действие очищает future.');
      ok(undo(first) === first && redo(first) === first && change(first, 'а') === first, 'Нет шага — тот же самый объект.');
    },
    ...plan('own', 'Plan'),
    ...plan('store', 'PlanStore'),
    closed: async (solution, context) => {
      const store = await service(solution.Plan, solution.Plan), open = ['tasks', 'minutes', 'refusal', 'canUndo', 'canRedo'].filter(name => 'set' in store[name]);
      same(open, [], 'Эти поля Plan можно записать снаружи, минуя команды: отдавайте computed или asReadonly().');
      await assertUiTypes(context, `
        import { inject } from '@angular/core';
        import { patchState } from '@ngrx/signals';
        import { Plan } from './plan';
        import { PlanStore } from './plan.store';
        import type { PlanView } from './tasks';
        const views: PlanView[] = [inject(Plan), inject(PlanStore)];
        const store = inject(PlanStore);
        // @ts-expect-error: Состояние PlanStore меняют только его методы. Не отключайте protectedState.
        patchState(store, { refusal: '' });
        // @ts-expect-error: Массив задач только для чтения.
        store.tasks().push(store.tasks()[0]);
      `);
    },
    single: async solution => {
      const { getState } = await import('@ngrx/signals'), store = await service(solution.PlanStore, solution.PlanStore);
      same(Object.keys(getState(store)).toSorted(), ['history', 'refusal'], 'В состоянии PlanStore только history и refusal. Минуты и признаки вычисляются.');
    },
  }, 'plan.ts', ['rules.ts', 'history.ts', 'plan.ts', 'plan.store.ts'], { library: ['tasks.ts'] }),
};
