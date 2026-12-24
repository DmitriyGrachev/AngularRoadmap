// Запуск из корня курса: node practice/foundations/w3-04-ex1/main.mjs
// TODO: в трёх строках импорта три ошибки. Node называет их по одной.
import { issues } from './model';
import makeFilter from './filters.mjs';
import { createCounter, memoise } from './tools.mjs';

const nextNumber = createCounter();
const shorten = memoize(title => title.slice(0, 12));
for (const issue of issues.filter(makeFilter({ status: 'OPEN', query: 'письмо' }))) {
  console.log(`${nextNumber()}. ${shorten(issue.title)}`);
}
