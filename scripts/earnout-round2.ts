// AlihMarket2, second round, with the buyer AGENT deciding: audit (kopi's owner since round one) lists kopi with
// an earn-out; beli values it on audited revenue, asks its LLM second opinion, and bids through its Agent Kit
// policy (beli.bid(..., 'v2')). The network settles; reviewer2 + human sign the earn-out (audit is the seller
// and beli the buyer, so neither signs); the bridge moves the name to beli. Each step is saved; reruns resume.
//   node scripts/earnout-round2.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { parseAbi, type Hex } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { send, read, approveUsdc, bizNode, pk } from '../agents/shared/alih.ts';
import { accountOf } from '../agents/shared/directory.ts';
import { BUILDER } from '../agents/shared/books.ts';
import { audit, mirror, hashOf } from '../verifier/pnl.ts';
import { bid } from '../agents/beli.ts';

process.loadEnvFile(new URL('../.env.ops', import.meta.url));
const FILE = new URL('../deployments/hedera-testnet.json', import.meta.url);
const D = JSON.parse(readFileSync(FILE, 'utf8'));
const S = (D.v2.round2 ??= {});
const save = () => writeFileSync(FILE, JSON.stringify(D, null, 2) + '\n');
const COURT = D.v2.AlihCourt2 as Hex, MARKET = D.v2.AlihMarket2 as Hex;
const courtAbi = parseAbi(['function bond(bytes32 biz, uint256 amount)']);
const marketAbi = parseAbi([
  'function list(bytes32 biz, uint64 window, uint256 claimTinybar, uint64 earnout) returns (uint256)',
  'function acceptBid(uint256 listing, uint256 bidId)',
  'function armDefault(uint256 listing)',
  'function listingCount() view returns (uint256)',
  'function bids(uint256) view returns (uint256 listing, address buyer, uint256 amount, bool live)',
  'function listings(uint256) view returns (bytes32 biz, address seller, uint64 window, uint64 earnout, uint8 state, uint256 claimTinybar, uint256 acceptedBid, uint256 settleAt, uint256 holdback, address settleSchedule, address defaultSchedule)',
  'function earnoutDigest(uint256 listing, uint256 auditedTinybar, bytes32 verdictHash) view returns (bytes32)',
  'function resolveEarnout(uint256 listing, uint256 auditedTinybar, bytes32 verdictHash, bytes[] sigs)',
]);
const node = bizNode('kopi');
const WINDOW = 120n, EARNOUT = 300n, CLAIM = 5_000_000n; // claim: 0.05 HBAR of outside revenue in 5 minutes
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const step = async (name: string, f: () => Promise<any>) => {
  if (S[name]) return S[name];
  const r = await f();
  S[name] = r?.hash ? { tx: r.hash, at: r.timestamp } : r;
  save(); console.log(name, JSON.stringify(S[name], (_, v) => (typeof v === 'bigint' ? String(v) : v)));
  return S[name];
};

await step('approveCourt', () => approveUsdc('AUDIT', COURT, 1_000_000n));
await step('bond', () => send('AUDIT', COURT, courtAbi, 'bond', [node, 1_000_000n]));
await step('list', async () => {
  const id = await read(MARKET, marketAbi, 'listingCount');
  const r = await send('AUDIT', MARKET, marketAbi, 'list', [node, WINDOW, CLAIM, EARNOUT]);
  return { tx: r.hash, at: r.timestamp, listing: String(id) };
});
const L = BigInt(S.list.listing);
// The buyer agent decides: audited valuation, LLM second opinion, listing lock, Agent Kit policy.
const decision = await step('beliDecision', async () => JSON.parse(JSON.stringify(await bid('kopi', undefined, 'v2'), (_, v) => (typeof v === 'bigint' ? String(v) : v))));
if (decision.action !== 'bid' || decision.status !== 'SUCCESS') { console.log('beli did not bid:', decision.action, decision.reason ?? decision.note ?? decision.error ?? ''); process.exit(0); }
await step('accept', () => send('AUDIT', MARKET, marketAbi, 'acceptBid', [L, BigInt(decision.bidId)], 3_000_000n));
await step('armDefault', () => send('OPS', MARKET, marketAbi, 'armDefault', [L], 2_000_000n));

let l = await read(MARKET, marketAbi, 'listings', [L]);
const end = Number(l[7]) + Number(EARNOUT);
S.settleAt = String(l[7]); S.settleSchedule = l[9]; S.defaultSchedule = l[10]; save();
while ((l = await read(MARKET, marketAbi, 'listings', [L]))[4] < 3) await sleep(10_000);
S.holdback = String(l[8]); S.price = String((await read(MARKET, marketAbi, 'bids', [BigInt(decision.bidId)]))[2]); S.claimTinybar = String(CLAIM); save();
console.log('settled by the network; holdback', Number(l[8]) / 1e6, 'USDC');

if (l[4] === 3 && !S.resolve) {
  while (Date.now() / 1000 < end + 8) await sleep(5_000);
  const business = await accountOf('kopi');
  const disclosed = Object.keys(BUILDER).filter((a) => a !== business);
  const a = await audit(mirror(), { business, disclosed, from: S.settleAt, to: String(end), method: 'alih-2' });
  const verdictHash = hashOf(a) as Hex, audited = BigInt(a.audited);
  const digest = await read(MARKET, marketAbi, 'earnoutDigest', [L, audited, verdictHash]);
  const sigs = await Promise.all(['REVIEWER2', 'HUMAN'].map((r) => privateKeyToAccount(pk(r)).signMessage({ message: { raw: digest } })));
  S.verdict = { business, from: S.settleAt, to: String(end), claimed: a.claimed, audited: a.audited, payments: a.payments, verdictHash }; save();
  await step('resolve', () => send('OPS', MARKET, marketAbi, 'resolveEarnout', [L, audited, verdictHash, sigs], 1_000_000n));
}
console.log('done; now: node agents/bridge.ts transfer2 kopi');
process.exit(0);
