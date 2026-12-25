import { describe, expect, it } from 'vitest';
import { changesOf } from './changes';

const before = { title: 'Название', description: 'Текст', priority: 'LOW' } as const;

describe('changesOf', () => {
  it('возвращает только отличия', () => {
    expect(changesOf(before, { ...before, priority: 'HIGH' })).toEqual({ priority: 'HIGH' });
  });

  it('стёртое описание — отличие, пробелы вокруг названия — нет', () => {
    expect(changesOf(before, { ...before, title: ' Название ', description: '' })).toEqual({ description: '' });
  });
});
