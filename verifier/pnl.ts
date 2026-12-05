// Audited revenue of an agent business, from the Hedera mirror node alone.
//
// gross    = every HBAR payment into the business account in the window
// claimed  = gross minus payments from accounts the business disclosed (ENSIP-28 accounts[296])
// audited  = claimed minus payments from payers proven related:
//   E1 creator: the payer account was created by the business or a related account (≤ maxHops)
//   E2 funding: most of the HBAR the payer held before paying came from a related account
//
// Pure given `get`: every query is bounded by `to`, so a recorded fixture replays the same verdict.
import { createHash } from 'node:crypto';

export type Get = (path: string) => Promise<any>;

/** Creators that prove nothing: the portal/faucet, system accounts, node and fee accounts. */
export function isSystem(id: string) {
  const [s, r, n] = id.split('.').map(Number);
  return s !== 0 || r !== 0 || n < 1000 || id === '0.0.1339';
}

/** "0.0.123-1700000000-000000001" or "0.0.123@1700000000.000000001" -> "0.0.123" */
export const payerOf = (txId: string) => txId.split(/[-@]/)[0];

export type Payment = { tx: string; ts: string; from: string; tinybar: number };

async function* transactions(get: Get, account: string, from: string, to: string) {
  let path: string | null = `/transactions?account.id=${account}&timestamp=gte:${from}&timestamp=lte:${to}&order=asc&limit=100&result=success`;
  while (path) {
    const page = await get(path);
    yield* page.transactions ?? [];
    path = page.links?.next ? page.links.next.replace(/^\/api\/v1/, '') : null;
  }
}

/** HBAR received by `account`, one entry per transaction, with the counterparty that paid it. */
export async function inbound(get: Get, account: string, from: string, to: string): Promise<Payment[]> {
  const out: Payment[] = [];
  for await (const t of transactions(get, account, from, to)) {
    if (t.name !== 'CRYPTOTRANSFER') continue;
    const got = (t.transfers ?? []).filter((x: any) => x.account === account).reduce((a: number, x: any) => a + x.amount, 0);
    if (got <= 0) continue;
    // The sender is the largest debit that is not a system/fee account. A facilitator that pays the
    // fee (x402) is debited only the fee, so the client who signed the transfer comes out on top.
    const debits = (t.transfers ?? []).filter((x: any) => x.amount < 0 && !isSystem(x.account) && x.account !== account).sort((a: any, b: any) => a.amount - b.amount);
    if (!debits.length) continue;
    out.push({ tx: t.transaction_id, ts: t.consensus_timestamp, from: debits[0].account, tinybar: got });
  }
  return out;
}

export type Creation = { account: string; creator: string; how: 'explicit' | 'auto-create'; tx: string; ts: string };

/** Who created `account`, from its creation record (PLAN §4 SPIKE-2). */
export async function creatorOf(get: Get, account: string): Promise<Creation | null> {
  const info = await get(`/accounts/${account}?transactions=false`);
  const ts = info.created_timestamp;
  const recs = (await get(`/transactions?timestamp=${ts}`)).transactions ?? [];
  const rec = recs.find((t: any) => t.entity_id === account && t.name === 'CRYPTOCREATEACCOUNT') ?? recs[0];
  if (!rec) return null;
  if ((rec.nonce ?? 0) === 0) return { account, creator: payerOf(rec.transaction_id), how: 'explicit', tx: rec.transaction_id, ts };
  // Child record of a transfer to an alias: the parent's payer created it.
  const all = (await get(`/transactions/${rec.transaction_id}`)).transactions ?? [];
  const parent = all.find((t: any) => (t.nonce ?? 0) === 0);
  return parent ? { account, creator: payerOf(parent.transaction_id), how: 'auto-create', tx: parent.transaction_id, ts } : null;
}

/** Share of HBAR `account` received before `before`, by sender. */
export async function fundingBefore(get: Get, account: string, before: string) {
  const info = await get(`/accounts/${account}?transactions=false`);
  const pays = await inbound(get, account, info.created_timestamp, before);
  const total = pays.reduce((a, p) => a + p.tinybar, 0);
  const by: Record<string, number> = {};
  for (const p of pays) by[p.from] = (by[p.from] ?? 0) + p.tinybar;
  // The creation transfer itself is funding too (initial balance or the auto-create amount).
  const c = await creatorOf(get, account);
  return { total, by, creation: c };
}

export type Evidence =
  | { type: 'E1'; payer: string; chain: Creation[] }
  | { type: 'E2'; payer: string; from: string; share: number; before: string };

/** Prove `payer` related to the set, by creator chain (E1) then by funding (E2). */
export async function prove(get: Get, payer: string, related: Set<string>, firstPayment: string, maxHops: number): Promise<Evidence | null> {
  const chain: Creation[] = [];
  for (let id = payer, hop = 0; hop < maxHops; hop++) {
    const c = await creatorOf(get, id);
    if (!c || isSystem(c.creator) || c.creator === id) break;
    chain.push(c);
    if (related.has(c.creator)) return { type: 'E1', payer, chain };
    id = c.creator;
  }
  const f = await fundingBefore(get, payer, firstPayment);
  for (const [from, amt] of Object.entries(f.by)) {
    const share = f.total ? amt / f.total : 0;
    if (related.has(from) && share >= 0.5) return { type: 'E2', payer, from, share, before: firstPayment };
  }
  return null;
}

export type Audit = {
  business: string; window: { from: string; to: string }; disclosed: string[];
  payments: number; gross: number; claimed: number; audited: number;
  byPayer: { payer: string; tinybar: number; count: number; status: 'disclosed' | 'proven-related' | 'arm-length' }[];
  evidence: Evidence[];
};

export async function audit(get: Get, opts: { business: string; disclosed: string[]; from: string; to: string; maxHops?: number }): Promise<Audit> {
  const { business, from, to, maxHops = 3 } = opts;
  const disclosed = [...new Set(opts.disclosed)].sort();
  const related = new Set([business, ...disclosed]);
  const pays = await inbound(get, business, from, to);
  const payers = new Map<string, { tinybar: number; count: number; first: string }>();
  for (const p of pays) {
    const e = payers.get(p.from) ?? { tinybar: 0, count: 0, first: p.ts };
    e.tinybar += p.tinybar; e.count++;
    payers.set(p.from, e);
  }
  const evidence: Evidence[] = [];
  const byPayer: Audit['byPayer'] = [];
  for (const [payer, e] of [...payers].sort(([a], [b]) => a.localeCompare(b))) {
    let status: Audit['byPayer'][number]['status'] = 'arm-length';
    if (related.has(payer)) status = 'disclosed';
    else {
      const ev = await prove(get, payer, related, e.first, maxHops);
      if (ev) { evidence.push(ev); status = 'proven-related'; }
    }
    byPayer.push({ payer, tinybar: e.tinybar, count: e.count, status });
  }
  const sum = (f: (s: string) => boolean) => byPayer.filter((p) => f(p.status)).reduce((a, p) => a + p.tinybar, 0);
  return {
    business, window: { from, to }, disclosed, payments: pays.length,
    gross: sum(() => true), claimed: sum((s) => s !== 'disclosed'), audited: sum((s) => s === 'arm-length'),
    byPayer, evidence,
  };
}

/** Canonical JSON (sorted keys) and its sha256: the hash a challenge and the HCS record quote. */
export function canonical(x: unknown): string {
  if (Array.isArray(x)) return `[${x.map(canonical).join(',')}]`;
  if (x && typeof x === 'object') return `{${Object.keys(x).sort().map((k) => `${JSON.stringify(k)}:${canonical((x as any)[k])}`).join(',')}}`;
  return JSON.stringify(x);
}
export const hashOf = (x: unknown) => '0x' + createHash('sha256').update(canonical(x)).digest('hex');

/** The live mirror node, optionally recording every answer into `record`. */
export function mirror(base = 'https://testnet.mirrornode.hedera.com/api/v1', record?: Record<string, any>): Get {
  return async (path) => {
    for (let i = 0; ; i++) {
      const r = await fetch(base + path);
      if (r.ok) { const j = await r.json(); if (record) record[path] = j; return j; }
      if (i >= 3 || (r.status < 500 && r.status !== 429)) throw new Error(`${r.status} ${path}`);
      await new Promise((s) => setTimeout(s, 500 * 2 ** i));
    }
  };
}

/** Replay a recorded fixture; a path it never saw is an error, not a network call. */
export const replay = (fixture: Record<string, any>): Get => async (path) => {
  if (!(path in fixture)) throw new Error(`not in fixture: ${path}`);
  return fixture[path];
};
