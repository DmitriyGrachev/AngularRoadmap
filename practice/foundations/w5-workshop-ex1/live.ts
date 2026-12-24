// Готовый файл: ваш слой данных против настоящего Java API.
// Терминал 1: npm.cmd run practice:api
// Терминал 2: node practice/foundations/w5-workshop-ex1/live.ts
import { createIssueApi } from './api.ts';
import { IssueList } from './issue-list.ts';

const api = createIssueApi((url, options) => fetch(`http://127.0.0.1:8080${url}`, options));
const list = new IssueList(api);
list.subscribe(state => {
  switch (state.kind) {
    case 'ready': console.log('готово:', state.issues.map(issue => `${issue.id} ${issue.status}`).join(', '), `(всего ${state.total})`); break;
    case 'failed': console.log('ошибка:', state.message); break;
    default: console.log(state.kind);
  }
});

await list.load({ status: 'OPEN', q: 'форму' });
if (list.state.kind === 'ready' && list.state.issues.length > 0) {
  const { id } = list.state.issues[0];
  console.log('меняем статус', id);
  await list.advance(id);
}
await list.load({ page: -1 }); // такой страницы не бывает: сервер ответит 400
