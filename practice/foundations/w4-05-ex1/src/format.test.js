import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatDay, plural } from './format.js';

test('слово согласуется с числом', () => {
  const words = [1, 2, 5, 11, 21].map(count => plural(count, 'заявка', 'заявки', 'заявок'));
  assert.deepEqual(words, ['1 заявка', '2 заявки', '5 заявок', '11 заявок', '21 заявка']);
});

test('дата показывается днём и месяцем', () => {
  assert.equal(formatDay('2026-10-01T09:00:00Z'), '1 октября');
});
