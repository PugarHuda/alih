// The README's headline numbers are the recorded audit, not prose: if the verifier changes, this fails.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { audit, replay, hashOf } from './pnl.ts';

const fx = JSON.parse(readFileSync(new URL('./fixtures/ramai.json', import.meta.url), 'utf8'));
const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');

test('README headline = replayed ramai audit', async () => {
  const a = await audit(replay(fx.responses), fx.opts);
  const hbar = (t: number) => String(t / 1e8);
  assert.ok(readme.includes(`**${a.payments} x402 payments: ${hbar(a.claimed)} HBAR claimed. ${hbar(a.audited)} HBAR audited.**`));
  const h = hashOf(a);
  assert.ok(readme.includes(`${h.slice(0, 10)}…${h.slice(-4)}`), 'verdict hash in README');
});
