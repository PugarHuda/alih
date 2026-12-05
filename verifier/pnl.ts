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

/** x402 facilitators pay the network fee for the client: a pass-through, never a payer of revenue. */
export const FACILITATORS = new Set(['0.0.7162784', '0.0.10571514']);

/** `from` is the largest debit; `froms` is every non-system account debited (all count as payers). */
export type Payment = { tx: string; ts: string; from: string; froms: string[]; tinybar: number; paidBy: Record<string, number> };

async function* transactions(get: Get, account: string, from: string, to: string) {
  let path: string | null = `/transactions?account.id=${account}&timestamp=gte:${from}&timestamp=lte:${to}&order=asc&limit=100&result=success`;
  while (path) {
    const page = await get(path);
    yield* page.transactions ?? [];
    path = page.links?.next ? page.links.next.replace(/^\/api\/v1/, '') : null;
  }
}

const debits = (t: any, except: string) => (t.transfers ?? [])
  .filter((x: any) => x.amount < 0 && !isSystem(x.account) && !FACILITATORS.has(x.account) && x.account !== except)
  .sort((a: any, b: any) => a.amount - b.amount) as { account: string; amount: number }[];
const debited = (t: any, except: string) => debits(t, except).map((x) => x.account);

/** HBAR received by `account`, one entry per transaction. `kinds` widens it to account creations. */
export async function inbound(get: Get, account: string, from: string, to: string, kinds = ['CRYPTOTRANSFER']): Promise<Payment[]> {
  const out: Payment[] = [];
  for await (const t of transactions(get, account, from, to)) {
    if (!kinds.includes(t.name)) continue;
    const got = (t.transfers ?? []).filter((x: any) => x.account === account).reduce((a: number, x: any) => a + x.amount, 0);
    if (got <= 0) continue;
    const d = debits(t, account);
    if (!d.length) continue;
    // Each sender is credited with as much of what arrived as it could have sent: min(its debit, got).
    // A multi-party transaction can then over-credit, never under-credit, a related sender: an
    // outsider's debit or a transfer to a third party cannot dilute it (fails toward the auditor).
    const paidBy: Record<string, number> = {};
    for (const x of d) paidBy[x.account] = Math.min(got, (paidBy[x.account] ?? 0) - x.amount);
    const froms = [...new Set(d.map((x) => x.account))];
    out.push({ tx: t.transaction_id, ts: t.consensus_timestamp, from: froms[0], froms, tinybar: got, paidBy });
  }
  return out;
}

/** `creators`: the fee payer of the creating transaction and every account that funded it. */
export type Creation = { account: string; creator: string; creators: string[]; how: 'explicit' | 'auto-create'; tx: string; ts: string };

/** Who created `account`, from its creation record (PLAN §4 SPIKE-2). */
export async function creatorOf(get: Get, account: string): Promise<Creation | null> {
  const info = await get(`/accounts/${account}?transactions=false`);
  const ts = info.created_timestamp;
  const recs = (await get(`/transactions?timestamp=${ts}`)).transactions ?? [];
  const rec = recs.find((t: any) => t.entity_id === account && t.name === 'CRYPTOCREATEACCOUNT') ?? recs[0];
  if (!rec) return null;
  let src = rec, how: Creation['how'] = 'explicit';
  if ((rec.nonce ?? 0) !== 0) {
    // Child record of a transfer to an alias: the parent transaction created it.
    const all = (await get(`/transactions/${rec.transaction_id}`)).transactions ?? [];
    src = all.find((t: any) => (t.nonce ?? 0) === 0);
    how = 'auto-create';
    if (!src) return null;
  }
  const creator = payerOf(src.transaction_id);
  const creators = [...new Set([creator, ...debited(src, account)])].filter((c) => !isSystem(c) && !FACILITATORS.has(c));
  return { account, creator, creators, how, tx: src.transaction_id, ts };
}

/** HBAR `account` received before `before`, by sender, including what it was created with. */
export async function fundingBefore(get: Get, account: string, before: string) {
  const info = await get(`/accounts/${account}?transactions=false`);
  const pays = await inbound(get, account, info.created_timestamp, before, ['CRYPTOTRANSFER', 'CRYPTOCREATEACCOUNT']);
  const by: Record<string, number> = {};
  for (const p of pays) for (const [f, amt] of Object.entries(p.paidBy)) by[f] = (by[f] ?? 0) + amt;
  return { total: pays.reduce((a, p) => a + p.tinybar, 0), by };
}

export type Evidence =
  | { type: 'E1'; payer: string; chain: Creation[] }
  | { type: 'E2'; payer: string; from: string[]; share: number; before: string }
  | { type: 'E3'; payer: string; from: string[]; tinybar: number; before: string }
  | { type: 'OWNER'; payer: string };

const WEEK = 7 * 86400;

/**
 * alih-2: the business's presumed owner, the account that created it or, failing that, first sent it
 * HBAR paying its own fee (an x402 customer's payment is fee-paid by the facilitator, so it never
 * qualifies). A hub (one that funded dozens of accounts, like a faucet) owns nothing.
 */
export async function presumedOwner(get: Get, business: string, to: string): Promise<string | null> {
  const c = await creatorOf(get, business);
  let owner = c?.creators.find((x) => x !== business) ?? null;
  if (!owner) {
    const info = await get(`/accounts/${business}?transactions=false`);
    for await (const t of transactions(get, business, info.created_timestamp, to)) {
      const d = debited(t, business);
      if (d.length && payerOf(t.transaction_id) === d[0] && (t.transfers ?? []).some((x: any) => x.account === business && x.amount > 0)) { owner = d[0]; break; }
      if (d.length) break; // the first inbound was someone else's x402 payment: no owner to presume
    }
  }
  if (!owner) return null;
  // A hub (faucet, portal) is a creator of many accounts, counted from account creations it paid for, not from
  // transfers: dust sent to 25 wallets costs nothing, 25 creations cost real fees and stay on the record.
  // ponytail: one page of history decides; past it the candidate stays the owner (fails closed: payments related).
  const page = await get(`/transactions?account.id=${owner}&timestamp=gte:0&timestamp=lte:${to}&order=asc&limit=100&result=success`);
  const created = new Set((page.transactions ?? []).filter((t: any) => t.name === 'CRYPTOCREATEACCOUNT' && t.entity_id && payerOf(t.transaction_id) === owner).map((t: any) => t.entity_id));
  return created.size >= 25 ? null : owner;
}

/** alih-2 E3, round trip: a related account sent the payer HBAR in the week before it first paid. */
export async function roundTrip(get: Get, payer: string, related: Set<string>, firstPayment: string): Promise<Evidence | null> {
  const before = String(Math.max(0, Math.floor(Number(firstPayment)) - WEEK));
  const got = await inbound(get, payer, before, firstPayment);
  const by: Record<string, number> = {};
  for (const p of got) for (const [f, amt] of Object.entries(p.paidBy)) if (related.has(f)) by[f] = (by[f] ?? 0) + amt;
  const from = Object.keys(by).sort();
  return from.length ? { type: 'E3', payer, from, tinybar: from.reduce((a, k) => a + by[k], 0), before: firstPayment } : null;
}

/** Who the audited revenue really comes from: distinct payers, the largest one's share, HHI (0-10000). */
export function concentration(byPayer: { payer: string; tinybar: number; status: string }[]) {
  const per = new Map<string, number>();
  for (const p of byPayer) if (p.status === 'arm-length') per.set(p.payer, (per.get(p.payer) ?? 0) + p.tinybar);
  const total = [...per.values()].reduce((a, b) => a + b, 0);
  const shares = [...per.values()].map((v) => v / (total || 1));
  return { payers: per.size, topShare: shares.length ? Math.max(...shares) : 0, hhi: Math.round(shares.reduce((a, s) => a + (s * 100) ** 2, 0)) };
}

/**
 * Prove `payer` related to the set: by creator chain (E1, breadth-first over creators and creation
 * funders), then by funding (E2: related senders together supplied at least half of what it held).
 * `hopLimit` is true when the chain was cut by maxHops rather than ending at a system account.
 */
export async function prove(get: Get, payer: string, related: Set<string>, firstPayment: string, maxHops: number): Promise<{ evidence: Evidence | null; hopLimit: boolean }> {
  let frontier: { id: string; chain: Creation[] }[] = [{ id: payer, chain: [] }];
  const seen = new Set([payer]);
  for (let hop = 0; hop < maxHops && frontier.length; hop++) {
    const next: typeof frontier = [];
    for (const { id, chain } of frontier) {
      const c = await creatorOf(get, id);
      if (!c) continue;
      for (const cr of c.creators) {
        if (related.has(cr)) return { evidence: { type: 'E1', payer, chain: [...chain, { ...c, creator: cr }] }, hopLimit: false };
        if (!seen.has(cr)) { seen.add(cr); next.push({ id: cr, chain: [...chain, { ...c, creator: cr }] }); }
      }
    }
    frontier = next;
  }
  const f = await fundingBefore(get, payer, firstPayment);
  const from = Object.keys(f.by).filter((a) => related.has(a)).sort();
  const share = f.total ? from.reduce((a, k) => a + f.by[k], 0) / f.total : 0;
  if (share >= 0.5) return { evidence: { type: 'E2', payer, from, share, before: firstPayment }, hopLimit: false };
  return { evidence: null, hopLimit: frontier.length > 0 };
}

export type Audit = {
  business: string; window: { from: string; to: string }; disclosed: string[];
  payments: number; gross: number; claimed: number; audited: number;
  byPayer: { payer: string; tinybar: number; count: number; status: 'disclosed' | 'proven-related' | 'unresolved' | 'arm-length' }[];
  evidence: Evidence[];
  /** Payers whose creator chain hit maxHops: neither proven nor counted as audited revenue. */
  unresolved: string[];
  /** alih-2 only. */
  method?: 'alih-2'; presumedOwner?: string | null; concentration?: ReturnType<typeof concentration>; transfersIn?: { count: number; tinybar: number };
};

/**
 * alih-1 (default) is what the court's verdicts were computed with and must keep its hash.
 * alih-2 adds the presumed owner to the related set, E3 round trips, and customer concentration.
 */
export async function audit(get: Get, opts: { business: string; disclosed: string[]; from: string; to: string; maxHops?: number; method?: 'alih-1' | 'alih-2' }): Promise<Audit> {
  const { business, from, to, maxHops = 6 } = opts;
  const v2 = opts.method === 'alih-2';
  const disclosed = [...new Set(opts.disclosed)].sort();
  const related = new Set([business, ...disclosed]);
  const owner = v2 ? await presumedOwner(get, business, to) : null;
  if (owner) related.add(owner);
  const all = await inbound(get, business, from, to);
  // alih-2: a sale is an x402 settlement (its fee paid by a facilitator). A plain transfer in, like an
  // owner's top-up, is not revenue at all; it is reported apart instead of being "proven" away.
  const pays = v2 ? all.filter((p) => FACILITATORS.has(payerOf(p.tx))) : all;
  const otherIn = all.filter((p) => !pays.includes(p));
  const first = new Map<string, string>();
  for (const p of pays) for (const f of p.froms) if (!first.has(f)) first.set(f, p.ts);

  // Prove until nothing changes: a wallet funded by an already-proven wallet is related too.
  const evidence = new Map<string, Evidence>();
  if (owner && first.has(owner) && !disclosed.includes(owner)) evidence.set(owner, { type: 'OWNER', payer: owner });
  let hopLimited = new Set<string>();
  for (let changed = true; changed; ) {
    changed = false;
    hopLimited = new Set();
    for (const payer of [...first.keys()].sort()) {
      if (related.has(payer)) continue;
      const r = await prove(get, payer, related, first.get(payer)!, maxHops);
      const e = r.evidence ?? (v2 ? await roundTrip(get, payer, related, first.get(payer)!) : null);
      if (e) { evidence.set(payer, e); related.add(payer); changed = true; }
      else if (r.hopLimit) hopLimited.add(payer);
    }
  }

  // A payment is related if any account that paid it is related.
  const statusOf = (p: Payment) => p.froms.some((f) => disclosed.includes(f) || f === business) ? 'disclosed' as const
    : p.froms.some((f) => evidence.has(f)) ? 'proven-related' as const
    : p.froms.some((f) => hopLimited.has(f)) ? 'unresolved' as const : 'arm-length' as const;
  const rows = new Map<string, Audit['byPayer'][number]>();
  for (const p of pays) {
    const status = statusOf(p);
    const key = `${p.from}|${status}`;
    const r = rows.get(key) ?? { payer: p.from, tinybar: 0, count: 0, status };
    r.tinybar += p.tinybar; r.count++;
    rows.set(key, r);
  }
  const byPayer = [...rows.values()].sort((a, b) => a.payer.localeCompare(b.payer) || a.status.localeCompare(b.status));
  const sum = (f: (s: string) => boolean) => byPayer.filter((p) => f(p.status)).reduce((a, p) => a + p.tinybar, 0);
  return {
    business, window: { from, to }, disclosed, payments: pays.length,
    gross: sum(() => true), claimed: sum((s) => s !== 'disclosed'), audited: sum((s) => s === 'arm-length'),
    byPayer, evidence: [...evidence.values()].sort((a, b) => a.payer.localeCompare(b.payer)),
    unresolved: [...hopLimited].filter((p) => !evidence.has(p)).sort(),
    ...(v2 ? { method: 'alih-2' as const, presumedOwner: owner, concentration: concentration(byPayer), transfersIn: { count: otherIn.length, tinybar: otherIn.reduce((a, p) => a + p.tinybar, 0) } } : {}),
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
