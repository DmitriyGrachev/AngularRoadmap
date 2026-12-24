import { formatDay } from './format.js';

export function renderIssues(list, issues) {
  list.replaceChildren(...issues.map(issue => {
    const item = document.createElement('li');
    item.textContent = `${formatDay(issue.createdAt)} — ${issue.title}`;
    return item;
  }));
}

/** Нужна была для отладки, сейчас её никто не вызывает. */
export function dumpIssues(issues) {
  console.table(issues, ['id', 'title']);
}
