// Образец теста. Запуск: npm.cmd run practice:test -- --watch=false
import { describe, expect, it } from 'vitest';
import { selectIssues } from './issue-query';
import { ISSUES } from './issues-data';

describe('selectIssues', () => {
  it('не меняет исходный массив', () => {
    const before = ISSUES.map(issue => issue.id);

    selectIssues(ISSUES, { status: null, priority: null, q: '', sort: 'title' });

    expect(ISSUES.map(issue => issue.id)).toEqual(before);
  });

  // Добавьте свои: отбор по статусу, поиск по номеру, порядок по срочности.
});
