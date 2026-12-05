// The browser verifier is the Node verifier: same source, same hashes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { browserSource } from '../scripts/build-browser-verifier.ts';
import { SOURCE } from './pnl.browser.ts';
import * as node from './pnl.ts';

test('pnl.browser.ts is up to date with pnl.ts (run scripts/build-browser-verifier.ts)', () => {
  assert.equal(SOURCE, browserSource());
});

test('the browser build hashes exactly like the Node build', async () => {
  const web = await import('data:text/javascript;base64,' + Buffer.from(SOURCE).toString('base64'));
  for (const x of [{}, { b: 1, a: ['ü', 2n.toString(), null] }, 'x'.repeat(1000), { nested: { long: 'é'.repeat(300) } }]) {
    assert.equal(web.hashOf(x), node.hashOf(x));
  }
  assert.equal(web.hashOf(''), node.hashOf(''));
});
