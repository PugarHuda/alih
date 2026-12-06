import { test } from 'node:test';
import assert from 'node:assert/strict';
import { a2aTarget } from './service.ts';

test('A2A text names one audit target and a window', () => {
  assert.deepEqual(a2aTarget('audit kopi.alih.eth'), { account: undefined, name: 'kopi.alih.eth', days: 7 });
  assert.deepEqual(a2aTarget('please audit 0.0.10388560 over 3 days'), { account: '0.0.10388560', name: undefined, days: 3 });
  assert.equal(a2aTarget('audit 9 days of nothing'), null);
  assert.equal(a2aTarget('audit x.eth over 30 days')!.days, 7); // only 1-7 is read
});
