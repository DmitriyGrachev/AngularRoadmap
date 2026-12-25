import { describe, expect, it } from 'vitest';
import { pageCount, readQuery, toParams } from './issue-query';

describe('readQuery', () => {
  it('читает адрес', () => {
    expect(readQuery({ status: 'OPEN', priority: 'HIGH', q: 'письмо', sort: 'title', page: '3' }))
      .toEqual({ status: 'OPEN', priority: 'HIGH', q: 'письмо', sort: 'title', page: 3 });
  });

  it('заменяет непонятное обычным', () => {
    const usual = { status: null, priority: null, q: '', sort: 'new', page: 1 };

    expect(readQuery({})).toEqual(usual);
    for (const page of ['0', '-1', '1.5', 'два', '']) expect(readQuery({ status: 'open', priority: '1', sort: 'random', page })).toEqual(usual);
  });
});

describe('toParams', () => {
  it('считает страницы с нуля и не отправляет незаданное', () => {
    expect(toParams(readQuery({ q: '   ' }))).toEqual({ page: 0, size: 10 });
    expect(toParams(readQuery({ q: ' отчёт ', status: 'DONE', page: '2' }))).toEqual({ page: 1, size: 10, status: 'DONE', q: 'отчёт' });
  });
});

describe('pageCount', () => {
  it('округляет вверх, а без заявок оставляет одну страницу', () => {
    expect([0, 1, 10, 11, 32].map(pageCount)).toEqual([1, 1, 1, 2, 4]);
  });
});
