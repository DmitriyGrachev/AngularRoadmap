// Запуск из корня курса: node practice/foundations/w3-04-ex1/example/main.mjs
import { log, history } from './journal.mjs';
import { greet } from './greeting.mjs';
import * as journal from './journal.mjs';

// Функция с памятью: переменная done живёт внутри, снаружи её не видно.
function once(action) {
  let done = false, result;
  return (...args) => {
    if (!done) {
      result = action(...args);
      done = true;
    }
    return result;
  };
}

const connect = once(name => {
  log(`подключение: ${name}`);
  return `связь с ${name}`;
});
console.log(connect('почта'), '|', connect('склад'));

greet('Анна');
console.log(history());
console.log(Object.keys(journal), journal.history === history);
