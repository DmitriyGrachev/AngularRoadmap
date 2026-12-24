import { issues } from './issues.js';
import { renderIssues } from './issue-list.js';
import { plural } from './format.js';

document.querySelector('#total').textContent = `Всего: ${plural(issues.length, 'заявка', 'заявки', 'заявок')}`;
renderIssues(document.querySelector('#issues'), issues);
