// AlihMarket2 on Hedera testnet, end to end: beli (kopi's owner since the v1 sale) lists kopi with a claim of
// outside revenue over a short earn-out, the audit agent buys it, the network settles it (HIP-1215), and after
// the earn-out two reviewers sign what the verifier found. Each step is saved, so a rerun resumes.
//   node scripts/earnout-demo.ts
// Reviewers here are reviewer2 + human: audit is the buyer, so it does not sign its own earn-out.
import { readFileSync, writeFileSync } from 'node:fs';
import { parseAbi, type Hex } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { send, read, approveUsdc, bizNode, pk, usdcBalance } from '../agents/shared/alih.ts';
import { accountOf } from '../agents/shared/directory.ts';
import { BUILDER } from '../agents/shared/books.ts';
import { audit, mirror, hashOf } from '../verifier/pnl.ts';
import { paidFetch } from '../agents/shared/pay.ts';

process.loadEnvFile(new URL('../.env.ops', import.meta.url));
const FILE = new URL('../deployments/hedera-testnet.json', import.meta.url);
const D = JSON.parse(readFileSync(FILE, 'utf8'));
D.v2 ??= {};
Object.assign(D.v2, { AlihCourt2: '0xaC75a8D1eF3668047Db285d268f9A3fA3154bc34', AlihMarket2: '0xc1C1039db30ed7c0bB1d484D7a290502048D6F86',
  ids: { AlihCourt2: '0.0.11747146', AlihMarket2: '0.0.11747148' },
  params: { minBond: '1 USDC', bondBps: 1000, holdbackBps: 2500, grace: 120, challengeDeposit: '0.5 USDC' } });
D.v2.demo ??= {};
const S = D.v2.demo;
const save = () => writeFileSync(FILE, JSON.stringify(D, null, 2) + '\n');
const COURT = D.v2.AlihCourt2 as Hex, MARKET = D.v2.AlihMarket2 as Hex;

const courtAbi = parseAbi([
  'function bond(bytes32 biz, uint256 amount)',
  'function bonds(bytes32) view returns (address owner, uint256 amount, uint256 lockedUntil)',
  'function market() view returns (address)',
]);
const marketAbi = parseAbi([
  'function list(bytes32 biz, uint64 window, uint256 claimTinybar, uint64 earnout) returns (uint256)',
  'function bid(uint256 listing, uint256 amount) returns (uint256)',
  'function acceptBid(uint256 listing, uint256 bidId)',
  'function armDefault(uint256 listing)',
  'function listingCount() view returns (uint256)',
  'function listings(uint256) view returns (bytes32 biz, address seller, uint64 window, uint64 earnout, uint8 state, uint256 claimTinybar, uint256 acceptedBid, uint256 settleAt, uint256 holdback, address settleSchedule, address defaultSchedule)',
  'function earnoutDigest(uint256 listing, uint256 auditedTinybar, bytes32 verdictHash) view returns (bytes32)',
  'function resolveEarnout(uint256 listing, uint256 auditedTinybar, bytes32 verdictHash, bytes[] sigs)',
]);
const BIZ = 'kopi', node = bizNode(BIZ);
const WINDOW = 60n, EARNOUT = 300n, CLAIM = 100_000_000n, PRICE = 2_000_000n; // claim: 1 HBAR outside revenue in 5 min
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const step = async (name: string, f: () => Promise<any>) => {
  if (S[name]) return S[name];
  const r = await f();
  S[name] = r?.hash ? { tx: r.hash, at: r.timestamp } : r;
  save();
  console.log(name, S[name]);
  return S[name];
};

if ((await read(COURT, courtAbi, 'market')).toLowerCase() !== MARKET.toLowerCase()) throw new Error('court not wired to market');
const beli = privateKeyToAccount(pk('BELI')).address;
console.log('beli', beli, Number(await usdcBalance(beli)) / 1e6, 'USDC');

await step('approveCourt', () => approveUsdc('BELI', COURT, 10_000_000n));
await step('bond', () => send('BELI', COURT, courtAbi, 'bond', [node, 1_000_000n]));
await step('approveMarket', () => approveUsdc('AUDIT', MARKET, PRICE));
await step('list', async () => {
  const id = await read(MARKET, marketAbi, 'listingCount');
  const r = await send('BELI', MARKET, marketAbi, 'list', [node, WINDOW, CLAIM, EARNOUT]);
  return { tx: r.hash, at: r.timestamp, listing: String(id) };
});
const L = BigInt(S.list.listing);
await step('bid', () => send('AUDIT', MARKET, marketAbi, 'bid', [L, PRICE]));
await step('accept', () => send('BELI', MARKET, marketAbi, 'acceptBid', [L, 0n], 3_000_000n));
await step('armDefault', () => send('OPS', MARKET, marketAbi, 'armDefault', [L], 2_000_000n));

let l = await read(MARKET, marketAbi, 'listings', [L]);
S.settleAt = String(l[7]); S.settleSchedule = l[9]; S.defaultSchedule = l[10]; save();
const end = Number(l[7]) + Number(EARNOUT);
console.log('settle scheduled', S.settleSchedule, 'earn-out ends', new Date(end * 1000).toISOString(), 'default', S.defaultSchedule);

while ((l = await read(MARKET, marketAbi, 'listings', [L]))[4] < 3) await sleep(10_000); // 3 = Earnout: the network settled it
S.holdback = String(l[8]); S.price = String(PRICE); S.claimTinybar = String(CLAIM); S.earnoutSeconds = String(EARNOUT); save();
console.log('settled by the network; holdback', Number(l[8]) / 1e6, 'USDC');

// Sales during the earn-out, all from one of our own agents: the verifier must not count them.
S.ownSales ??= [];
while (S.ownSales.length < 2 && Date.now() / 1000 < end - 30) {
  try {
    const r = await paidFetch('AUDIT', 'https://alih-sooty.vercel.app/kopi/v1/brief');
    S.ownSales.push(r.tx); save();
    console.log('own sale', r.tx);
  } catch (e: any) {
    if (e?.settledTx) { S.ownSales.push(e.settledTx); save(); console.log('own sale (settled despite the error)', e.settledTx); continue; }
    if (/do not retry/.test(e?.message ?? '')) throw e;
    console.log('sale failed, retrying:', String(e?.message ?? e).slice(0, 120)); await sleep(5_000);
  }
}

if (l[4] === 3) {
  while (Date.now() / 1000 < end + 8) await sleep(5_000); // mirror node catches up
  const business = await accountOf(BIZ);
  // Our own accounts are disclosed: money from the builder is never outside revenue.
  const disclosed = Object.keys(BUILDER).filter((a) => a !== business);
  const a = await audit(mirror(), { business, disclosed, from: S.settleAt, to: String(end), method: 'alih-2' });
  const verdictHash = hashOf(a) as Hex;
  const audited = BigInt(a.audited);
  const digest = await read(MARKET, marketAbi, 'earnoutDigest', [L, audited, verdictHash]);
  const sigs = await Promise.all(['REVIEWER2', 'HUMAN'].map((r) => privateKeyToAccount(pk(r)).signMessage({ message: { raw: digest } })));
  S.verdict = { business, from: S.settleAt, to: String(end), claimed: a.claimed, audited: a.audited, payments: a.payments, verdictHash };
  save();
  await step('resolve', () => send('OPS', MARKET, marketAbi, 'resolveEarnout', [L, audited, verdictHash, sigs], 1_000_000n));
}
l = await read(MARKET, marketAbi, 'listings', [L]);
console.log('final state', l[4], 'beli', Number(await usdcBalance(beli)) / 1e6, 'USDC');
process.exit(0);
