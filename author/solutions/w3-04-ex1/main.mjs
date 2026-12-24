import { issues } from './model.mjs';
import { makeFilter } from './filters.mjs';
import { createCounter, memoize } from './tools.mjs';

const nextNumber = createCounter();
const shorten = memoize(title => title.slice(0, 12));
for (const issue of issues.filter(makeFilter({ status: 'OPEN', query: 'письмо' }))) {
  console.log(`${nextNumber()}. ${shorten(issue.title)}`);
}
