import assert from 'node:assert/strict';
import { checkTargets } from './check-targets.mjs';
import { bugTargets } from './bug-targets.mjs';
import { middleTargets } from './middle-targets.mjs';
import { describe } from './lesson-targets/define.mjs';
import { lessonTargets } from './lesson-targets/index.mjs';

const issues = () => [
  { id: 'A-1', title: 'Исправить поиск', status: 'OPEN' },
  { id: 'A-2', title: 'Сверстать форму', status: 'DONE' },
  { id: 'A-3', title: 'Проверить список', status: 'OPEN' },
  { id: 'A-4', title: 'Подключить API', status: 'IN_PROGRESS' },
];

const pilotChecks = {
  'filter-open': solution => {
    const data = issues();
    assert.deepEqual(solution.filterIssues(data, 'OPEN'), [data[0], data[2]], 'Верните только OPEN, сохранив порядок.');
    assert.deepEqual(solution.filterIssues(data, 'DONE'), [data[1]], 'Фильтр должен использовать переданный статус.');
    assert.deepEqual(solution.filterIssues(data, 'IN_PROGRESS'), [data[3]], 'Фильтр должен поддерживать IN_PROGRESS.');
    assert.deepEqual(solution.filterIssues(data, 'UNKNOWN'), [], 'При отсутствии совпадений нужен пустой массив.');
  },
  'immutable-input': solution => {
    const data = Object.freeze(issues().map(Object.freeze)), before = structuredClone(data);
    solution.filterIssues(data, 'OPEN'); solution.labelIssues(data);
    assert.deepEqual(data, before, 'Исходный массив и объекты должны оставаться прежними.');
  },
  'empty-list': solution => {
    assert.deepEqual(solution.filterIssues([], 'OPEN'), [], 'Пустой список фильтруется в [].');
    assert.deepEqual(solution.labelIssues([]), [], 'У пустого списка нет подписей.');
  },
  labels: solution => assert.deepEqual(solution.labelIssues(issues()), ['A-1: Исправить поиск', 'A-2: Сверстать форму', 'A-3: Проверить список', 'A-4: Подключить API'], 'Верните строку «id: title» для каждой заявки.'),
};

// Commands are code-owned; catalogue data can only select one registered key.
export const targets = Object.freeze({ 'foundations-w2-03': Object.freeze({ solutionFile: 'solution.mjs', checks: pilotChecks }), ...lessonTargets, ...checkTargets, ...bugTargets, ...middleTargets });

/** Checks throw plain errors with an explanation; anything else is the learner's code that crashed. */
const explain = error => (error?.constructor === Error || error?.code === 'ERR_ASSERTION' ? error.message : `Код остановился с ошибкой ${describe(error)}`).slice(0, 2000);

/** A promise that never settles would end the process without a word, so every check has its own limit. */
async function inTime(action, ms) {
  let timer;
  // Started before the check: some checks watch the timers of the learner's code.
  const late = new Promise((_, fail) => { timer = setTimeout(() => fail(new Error(`Проверка не дождалась результата за ${ms / 1000} с. Обычно это Promise, который никогда не выполняется, или поток, который не заканчивается и не сообщает об ошибке.`)), ms); });
  try { return await Promise.race([action(), late]); } finally { clearTimeout(timer); }
}

export async function runTarget(key, solution, context = {}) {
  const target = Object.hasOwn(targets, key) ? targets[key] : undefined;
  if (!target) throw new Error(`Неизвестный targetKey ${key}.`);
  const checks = [], { unhandled = [], progress = () => {}, only = [] } = context, limit = target.timeoutMs ? target.timeoutMs - 5000 : 8000;
  for (const [id, check] of Object.entries(target.checks)) {
    if (only.length && !only.includes(id)) continue;
    await progress(id); // an endless loop stops the whole process, and only this message survives
    try {
      // A check that starts another program has to stop it by `until`, before the check itself is given up.
      await inTime(() => check(solution, { ...context, until: Date.now() + limit - 2000 }), limit);
      // Errors that nobody awaits surface after the check itself, so give them one turn of the event loop.
      await new Promise(resolve => setImmediate(resolve));
      if (unhandled.length) throw new Error(`Ошибку никто не обработал: ${unhandled[0]?.message ?? unhandled[0]}. Возможно, не хватает await или catch.`);
      checks.push({ id, status: 'passed', message: 'Условие выполнено.' });
    } catch (error) { checks.push({ id, status: 'failed', message: explain(error) }); }
    unhandled.length = 0;
  }
  return checks;
}
