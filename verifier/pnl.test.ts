// Replays the recorded ramai audit with no network. The README's hero numbers come from here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { audit, replay, hashOf, isSystem, payerOf, canonical } from './pnl.ts';

const fx = JSON.parse(readFileSync(new URL('./fixtures/ramai.json', import.meta.url), 'utf8'));
const deploy = JSON.parse(readFileSync(new URL('../deployments/hedera-testnet.json', import.meta.url), 'utf8'));
const { h1, h2 } = deploy.ramaiHidden;
const HBAR = 1e8;

test('ramai: 30 sales claimed, 27 came from two wallets ramai created', async () => {
  const a = await audit(replay(fx.responses), fx.opts);
  assert.equal(a.payments, 30);
  assert.equal(a.gross, 3 * HBAR);
  assert.equal(a.claimed, 3 * HBAR, 'nothing disclosed, so everything is claimed as revenue');
  assert.equal(a.audited, 0.3 * HBAR, 'only the 3 sales to an unrelated buyer survive');
  const ev = Object.fromEntries(a.evidence.map((e) => [e.payer, e]));
  assert.equal(ev[h1].type, 'E1');
  assert.deepEqual((ev[h1] as any).chain.map((c: any) => [c.how, c.creator]), [['explicit', fx.opts.business]]);
  assert.deepEqual((ev[h2] as any).chain.map((c: any) => [c.how, c.creator]), [['auto-create', h1], ['explicit', fx.opts.business]]);
});

test('the verdict replays byte for byte: same hash as when recorded', async () => {
  assert.equal(hashOf(await audit(replay(fx.responses), fx.opts)), fx.hash);
});

test('ENSIP-28 disclosure moves money from claimed to excluded, and leaves audited unchanged', async () => {
  const a = await audit(replay(fx.responses), { ...fx.opts, disclosed: [h1] });
  assert.equal(a.byPayer.find((p) => p.payer === h1)!.status, 'disclosed');
  assert.ok(a.claimed < 3 * HBAR);
  assert.equal(a.audited, 0.3 * HBAR);
  // H2 is still caught, now through the disclosed H1.
  assert.equal(a.evidence.find((e) => e.payer === h2)!.type, 'E1');
});

test('portal, system and node accounts are never evidence', () => {
  for (const id of ['0.0.2', '0.0.98', '0.0.800', '0.0.1339', '0.0.999']) assert.ok(isSystem(id), id);
  assert.ok(!isSystem('0.0.10388560'));
});

test('payer of a mirror or SDK transaction id', () => {
  assert.equal(payerOf('0.0.7162784-1796470779-741560770'), '0.0.7162784');
  assert.equal(payerOf('0.0.7162784@1796470779.741560770'), '0.0.7162784');
});

test('canonical JSON ignores key order', () => {
  assert.equal(canonical({ b: 1, a: [{ d: 2, c: 3 }] }), canonical({ a: [{ c: 3, d: 2 }], b: 1 }));
});
