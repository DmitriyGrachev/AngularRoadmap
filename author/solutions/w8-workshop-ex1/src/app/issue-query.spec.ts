// Образец теста. Запуск: npm.cmd run practice:test -- --watch=false
import { describe, expect, it } from 'vitest';
import { type IssueQuery, selectIssues } from './issue-query';
import { ISSUES } from './issues-data';

describe('selectIssues', () => {
  it('не меняет исходный массив', () => {
    const before = ISSUES.map(issue => issue.id);

    selectIssues(ISSUES, { status: null, priority: null, q: '', sort: 'title' });

    expect(ISSUES.map(issue => issue.id)).toEqual(before);
  });

  const ids = (query: Partial<IssueQuery>) => selectIssues(ISSUES, { status: null, priority: null, q: '', sort: 'new', ...query }).map(issue => issue.id);

  it('отбирает по статусу и срочности сразу', () => {
    expect(ids({ status: 'OPEN', priority: 'HIGH' })).toEqual(['ISS-011', 'ISS-001']);
  });

  it('ищет в названии и номере, не различая регистр и крайние пробелы', () => {
    expect(ids({ q: '  ПИСЬМ ' })).toEqual(['ISS-005', 'ISS-001']);
    expect(ids({ q: 'iss-007' })).toEqual(['ISS-007']);
  });

  it('ставит срочные первыми, а среди равных — новые', () => {
    expect(ids({ status: 'OPEN', sort: 'priority' })).toEqual(['ISS-011', 'ISS-001', 'ISS-008', 'ISS-003', 'ISS-009', 'ISS-006']);
  });
});
