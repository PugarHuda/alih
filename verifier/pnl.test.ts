// Replays the recorded ramai audit with no network. The README's hero numbers come from here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { audit, replay, hashOf, isSystem, payerOf, canonical, concentration, type Get } from './pnl.ts';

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
  // H2 is caught through H1 once H1 is proven: auto-created by it.
  assert.deepEqual((ev[h2] as any).chain.map((c: any) => [c.how, c.creator]), [['auto-create', h1]]);
  assert.deepEqual(a.unresolved, []);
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

// A tiny fake mirror node for the evasions the review named. Accounts: B business, X unrelated.
type Tx = { id: string; ts: string; name: string; transfers: [string, number][]; entity?: string; nonce?: number };
function fakeMirror(accounts: Record<string, string>, txs: Tx[]): Get {
  const view = (t: Tx) => ({ transaction_id: t.id, consensus_timestamp: t.ts, name: t.name, entity_id: t.entity ?? null, nonce: t.nonce ?? 0,
    transfers: t.transfers.map(([account, amount]) => ({ account, amount })) });
  return async (path) => {
    let m = path.match(/^\/accounts\/([\d.]+)\?/);
    if (m) return { created_timestamp: accounts[m[1]] };
    m = path.match(/^\/transactions\?timestamp=([\d.]+)$/);
    if (m) return { transactions: txs.filter((t) => t.ts === m![1]).map(view) };
    m = path.match(/^\/transactions\/(.+)$/);
    if (m) return { transactions: txs.filter((t) => t.id === m![1]).map(view) };
    m = path.match(/account\.id=([\d.]+)&timestamp=gte:([\d.]+)&timestamp=lte:([\d.]+)/);
    if (m) return { transactions: txs.filter((t) => t.transfers.some(([a]) => a === m![1]) && +t.ts >= +m![2] && +t.ts <= +m![3]).sort((a, b) => +a.ts - +b.ts).map(view), links: {} };
    throw new Error(path);
  };
}
const create = (id: string, by: string, ts: string, fundedBy = by, amount = 100): Tx =>
  ({ id: `${by}-${ts}`, ts, name: 'CRYPTOCREATEACCOUNT', entity: id, transfers: [[fundedBy, -amount], [id, amount]] });
const pay = (from: string[], to: string, ts: string, amount = 10): Tx =>
  ({ id: `0.0.7162784-${ts}`, ts, name: 'CRYPTOTRANSFER', transfers: [...from.map((f) => [f, -amount / from.length] as [string, number]), [to, amount], ['0.0.7162784', -1], ['0.0.98', 1]] });
const B = '0.0.5000', X = '0.0.6000', WINDOW = { from: '0', to: '999' };

test('E1 follows the account that funded a creation, not only the fee payer', async () => {
  // X pays the fee to create P, but B supplies its initial balance.
  const get = fakeMirror({ [B]: '1', [X]: '1', '0.0.7001': '10' }, [create('0.0.7001', X, '10', B), pay(['0.0.7001'], B, '20')]);
  const a = await audit(get, { business: B, disclosed: [], ...WINDOW });
  assert.equal(a.audited, 0);
});

test('E2 adds up related senders: two related wallets at 40% each prove the payer', async () => {
  const P = '0.0.7002', R1 = '0.0.7003', R2 = '0.0.7004';
  const get = fakeMirror({ [B]: '1', [X]: '1', [P]: '10' }, [
    create(P, '0.0.2', '10', '0.0.2', 20), pay([R1], P, '11', 40), pay([R2], P, '12', 40), pay([P], B, '20')]);
  const a = await audit(get, { business: B, disclosed: [R1, R2], ...WINDOW });
  assert.equal(a.audited, 0);
  assert.equal(a.evidence[0].type, 'E2');
});

test('a related wallet that co-signs a payment with an outsider still makes it related', async () => {
  const H = '0.0.7005';
  const get = fakeMirror({ [B]: '1', [X]: '1', [H]: '10' }, [create(H, B, '10'), pay([X, H], B, '20')]);
  const a = await audit(get, { business: B, disclosed: [], ...WINDOW });
  assert.equal(a.audited, 0);
});

test('a chain cut by maxHops is reported as unresolved, not silently clean', async () => {
  const accts: Record<string, string> = { [B]: '1' }; const txs: Tx[] = [];
  let prev = '0.0.8000'; accts[prev] = '2'; txs.push(create(prev, '0.0.2', '2'));
  for (let i = 1; i <= 8; i++) { const id = `0.0.${8000 + i}`; accts[id] = String(2 + i); txs.push(create(id, prev, String(2 + i))); prev = id; }
  txs.push(pay([prev], B, '50'));
  const a = await audit(fakeMirror(accts, txs), { business: B, disclosed: [], ...WINDOW, maxHops: 3 });
  assert.deepEqual(a.unresolved, [prev]);
  assert.equal(a.audited, 0, 'fail closed: unresolved money is not audited revenue');
  assert.equal(a.byPayer[0].status, 'unresolved');
});

test('E2 credits funders by what they actually sent: a 1-tinybar co-signer cannot dilute a related funder', async () => {
  const P = '0.0.7010', R = '0.0.7011', D1 = '0.0.7012', D2 = '0.0.7013';
  const fund: Tx = { id: `${R}-11`, ts: '11', name: 'CRYPTOTRANSFER', transfers: [[R, -90], [D1, -1], [D2, -1], [P, 92]] };
  const get = fakeMirror({ [B]: '1', [P]: '10' }, [create(P, '0.0.2', '10', '0.0.2', 8), fund, pay([P], B, '20')]);
  const a = await audit(get, { business: B, disclosed: [R], ...WINDOW });
  assert.equal(a.audited, 0);
});

test('E2: money a related sender routed to a third party in the same transaction does not dilute it', async () => {
  const P = '0.0.7020', R = '0.0.7021', D = '0.0.7022', Z = '0.0.7023';
  // R sends 900 to Z and 60 to P; outsider D sends 40 to P. P got 100, at least 60 of it from R.
  const fund: Tx = { id: `${R}-11`, ts: '11', name: 'CRYPTOTRANSFER', transfers: [[R, -960], [D, -40], [Z, 900], [P, 100]] };
  const get = fakeMirror({ [B]: '1', [P]: '10' }, [create(P, '0.0.2', '10', '0.0.2', 1), fund, pay([P], B, '20')]);
  const a = await audit(get, { business: B, disclosed: [R], ...WINDOW });
  assert.equal(a.audited, 0);
});

// alih-2: presumed owner, round trips, concentration. alih-1 above is unchanged (court verdicts).
test('alih-2: the account that created the business is its presumed owner; its payments are not revenue', async () => {
  const O = '0.0.7100';
  const get = fakeMirror({ [B]: '5', [O]: '1', [X]: '1' }, [create(B, O, '5'), pay([O], B, '20'), pay([X], B, '21')]);
  const v1 = await audit(get, { business: B, disclosed: [], ...WINDOW });
  const v2 = await audit(get, { business: B, disclosed: [], ...WINDOW, method: 'alih-2' });
  assert.equal(v1.audited, 20, 'alih-1 cannot see the owner');
  assert.equal(v2.audited, 10);
  assert.equal(v2.presumedOwner, O);
  assert.equal(v2.evidence[0].type, 'OWNER');
});

test('alih-2: a sibling funded by the owner is proven through it', async () => {
  const O = '0.0.7100', S = '0.0.7101';
  const get = fakeMirror({ [B]: '5', [O]: '1', [S]: '6' }, [create(B, O, '5'), create(S, O, '6'), pay([S], B, '20')]);
  assert.equal((await audit(get, { business: B, disclosed: [], ...WINDOW })).audited, 10);
  assert.equal((await audit(get, { business: B, disclosed: [], ...WINDOW, method: 'alih-2' })).audited, 0);
});

test('alih-2 E3: money the business sent out and that comes back as a payment is not revenue', async () => {
  const P = '0.0.7102';
  // P was funded by an outsider (E2 fails), then got a small kick-back from B the day before paying.
  const kick: Tx = { id: `${B}-15`, ts: '15', name: 'CRYPTOTRANSFER', transfers: [[B, -5], [P, 5]] };
  const get = fakeMirror({ [B]: '1', [P]: '10', [X]: '1' }, [create(P, X, '10', X, 100), kick, pay([P], B, '20')]);
  assert.equal((await audit(get, { business: B, disclosed: [], ...WINDOW })).audited, 10);
  const v2 = await audit(get, { business: B, disclosed: [], ...WINDOW, method: 'alih-2' });
  assert.equal(v2.audited, 0);
  assert.equal(v2.evidence[0].type, 'E3');
});

test('alih-2: a hub (faucet-like creator) is nobody\'s owner', async () => {
  const H = '0.0.7200';
  const txs: Tx[] = [create(B, H, '5')];
  for (let i = 0; i < 30; i++) txs.push(create(`0.0.${7300 + i}`, H, String(6 + i)));
  txs.push(pay([H], B, '50'));
  const v2 = await audit(fakeMirror({ [B]: '5', [H]: '1' }, txs), { business: B, disclosed: [], ...WINDOW, method: 'alih-2' });
  assert.equal(v2.presumedOwner, null);
  assert.equal(v2.audited, 10);
});

test('alih-2: dust sent to many wallets does not make an owner a hub', async () => {
  const O = '0.0.7400';
  const txs: Tx[] = [create(B, O, '5')];
  for (let i = 0; i < 30; i++) txs.push({ id: `${O}-${6 + i}`, ts: String(6 + i), name: 'CRYPTOTRANSFER', transfers: [[O, -1], [`0.0.${7500 + i}`, 1]] });
  txs.push(pay([O], B, '50'));
  const v2 = await audit(fakeMirror({ [B]: '5', [O]: '1' }, txs), { business: B, disclosed: [], ...WINDOW, method: 'alih-2' });
  assert.equal(v2.presumedOwner, O);
  assert.equal(v2.audited, 0);
});

test('concentration: one payer is HHI 10000; two equal payers 5000', () => {
  assert.deepEqual(concentration([{ payer: 'a', tinybar: 7, status: 'arm-length' }]), { payers: 1, topShare: 1, hhi: 10000 });
  assert.equal(concentration([{ payer: 'a', tinybar: 5, status: 'arm-length' }, { payer: 'b', tinybar: 5, status: 'arm-length' }, { payer: 'c', tinybar: 99, status: 'proven-related' }]).hhi, 5000);
});
