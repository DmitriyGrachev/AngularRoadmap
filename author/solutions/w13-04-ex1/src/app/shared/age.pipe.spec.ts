import { describe, expect, it } from 'vitest';
import { AgePipe } from './age.pipe';

const NOW = Date.parse('2026-10-20T12:00:00Z'), HOUR = 60, DAY = 24 * HOUR;

describe('AgePipe', () => {
  it.each([
    [0, 'только что'],
    [0.99, 'только что'],
    [1, '1 мин'],
    [HOUR - 1, '59 мин'],
    [HOUR, '1 ч'],
    [2 * HOUR - 1, '1 ч'],
    [DAY - 1, '23 ч'],
    [DAY, '1 дн.'],
    [2 * DAY - 1, '1 дн.'],
  ])('%s мин назад — «%s»', (minutes, text) => {
    const since = new Date(NOW - minutes * 60_000).toISOString();

    expect(new AgePipe().transform(since, NOW)).toBe(text);
  });
});
