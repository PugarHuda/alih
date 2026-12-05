// beli.alih.eth: the buyer. It prices a listed business on AUDITED revenue (its own verifier run, not
// the seller's claim), swaps HBAR for exactly the USDC it needs on SaucerSwap, and bids in escrow.
// Policy is code on the execution path, not a prompt: bid cap, slippage cap, audit must be complete.
//
//   node agents/beli.ts value <biz>
//   node agents/beli.ts bid <biz>
import { privateKeyToAccount } from 'viem/accounts';
import { audit, mirror, hashOf } from '../verifier/pnl.ts';
import { checkedPrice, swapHbarForUsdc } from './shared/saucer.ts';
import { MARKET, marketAbi, bizNode, send, read, usdcBalance, approveUsdc, pk } from './shared/alih.ts';
import { disclosedOf, accountOf } from './shared/directory.ts';
import { submit, TOPICS } from './shared/hcs.ts';

export const POLICY = {
  multiple: 3,               // price = audited revenue in the window x 3
  maxBidUsdc: 10,            // hot-wallet cap; above it a human co-signs (scheduled transaction)
  maxSlippageBps: 100,
  minAuditedShare: 0.5,      // walk away if less than half of the claimed revenue survives audit
};
export const SINCE = String(Date.UTC(2026, 11, 3, 17) / 1000); // hacking started, Fri 4 Dec 00:00 WIB

export async function value(biz: string) {
  const business = await accountOf(biz);
  const disclosed = await disclosedOf(biz);
  const a = await audit(mirror(), { business, disclosed, from: SINCE, to: String(Math.floor(Date.now() / 1000)) });
  if (a.unresolved.length) throw new Error(`audit incomplete: ${a.unresolved.join(', ')}`);
  const perHbar = (await checkedPrice()).ref; // 30-min SaucerSwap TWAP, USDC (6dp) per HBAR; spot must agree within 2%
  const auditedHbar = a.audited / 1e8, claimedHbar = a.claimed / 1e8;
  const usdc = (auditedHbar * POLICY.multiple * Number(perHbar)) / 1e6;
  const share = a.claimed ? a.audited / a.claimed : 0;
  return { biz, business, claimedHbar, auditedHbar, share, usdcPerHbar: Number(perHbar) / 1e6, priceUsdc: Math.floor(usdc * 1e6) / 1e6, auditHash: hashOf(a), evidence: a.evidence.length };
}

export async function bid(biz: string) {
  const v = await value(biz);
  const listing = Number(await read(MARKET, marketAbi, 'activeListing', [bizNode(biz)])) - 1;
  if (listing < 0) throw new Error(`${biz} is not listed`);
  const decision = { agent: 'beli', action: 'bid', biz, listing, ...v, policy: POLICY } as any;
  if (v.share < POLICY.minAuditedShare) decision.note = `only ${(v.share * 100).toFixed(0)}% of claimed revenue is arm's-length; bidding on that part only`;
  if (v.priceUsdc > POLICY.maxBidUsdc) {
    decision.action = 'escalate';
    decision.note = `price ${v.priceUsdc} USDC is over the ${POLICY.maxBidUsdc} USDC cap: needs the human co-signer`;
    await log(decision);
    return decision;
  }
  const me = privateKeyToAccount(pk('BELI')).address;
  const need = BigInt(Math.round(v.priceUsdc * 1e6));
  const have = await usdcBalance(me);
  if (have < need) {
    const tinybar = ((need - have) * 100_000_000n * 103n) / (BigInt(Math.round(v.usdcPerHbar * 1e6)) * 100n);
    const s = await swapHbarForUsdc(pk('BELI'), tinybar, POLICY.maxSlippageBps);
    decision.swap = { hbar: Number(tinybar) / 1e8, quotedUsdc: Number(s.quoted) / 1e6, minUsdc: Number(s.min) / 1e6, tx: s.hash };
  }
  await approveUsdc('BELI', MARKET, need);
  const r = await send('BELI', MARKET, marketAbi, 'bid', [BigInt(listing), need]);
  decision.tx = r.hash;
  decision.bidId = await bidIdOf(r.hash);
  await log(decision);
  return decision;
}

/** The BidPlaced event's first indexed topic is the bid id. */
async function bidIdOf(hash: string) {
  const rx = await (await fetch(`https://testnet.mirrornode.hedera.com/api/v1/contracts/results/${hash}`)).json();
  const log = rx.logs?.find((l: any) => l.topics?.length === 4);
  return log ? Number(BigInt(log.topics[1])) : null;
}

async function log(d: object) {
  if (TOPICS) await submit(TOPICS.decisions, 'BELI', { v: 1, ...d });
}

if (import.meta.main) {
  const [cmd, biz] = process.argv.slice(2);
  if (cmd === 'value') console.log(await value(biz));
  else if (cmd === 'bid') console.log(await bid(biz));
  else console.log('usage: value <biz> | bid <biz>');
  process.exit(0);
}
