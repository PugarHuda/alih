// beli.alih.eth: the buyer. It prices a listed business on AUDITED revenue (its own verifier run, not
// the seller's claim), swaps HBAR for exactly the USDC it needs on SaucerSwap, and bids in escrow.
// Policy is code on the execution path, not a prompt: bid cap, slippage cap, audit must be complete.
//
//   node agents/beli.ts value <biz>
//   node agents/beli.ts bid <biz>
import { privateKeyToAccount } from 'viem/accounts';
import { audit, mirror, hashOf } from '../verifier/pnl.ts';
import { checkedPrice } from './shared/saucer.ts';
import { usdcBalance, pk } from './shared/alih.ts';
import { runTool, TOOLS, LIMITS } from './shared/kit.ts';
import { proposeTopUp, topUpMemo, excessOver, approvedTopUp } from './shared/vault.ts';
import { disclosedOf, accountOf } from './shared/directory.ts';
import { submit, TOPICS } from './shared/hcs.ts';

export const POLICY = {
  multiple: 3,               // price = audited revenue in the window x 3
  maxBidUsdc: LIMITS.maxBidUsdc, // hot-wallet cap (enforced by AlihBuyerPolicy); above it a human co-signs
  maxSlippageBps: LIMITS.maxSlippageBps,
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

export async function bid(biz: string, approval?: string) {
  const v = await value(biz);
  if (approval) {
    // The human approved one exact bid. Bid that amount, if the valuation has not moved more than 2%.
    if (!/^0\.0\.\d+$/.test(approval)) throw new Error('approval must be a schedule id 0.0.N');
    const memo = (await (await fetch(`https://testnet.mirrornode.hedera.com/api/v1/schedules/${approval}`)).json()).memo ?? '';
    const m = /^alih top-up ([\d.]+) USDC for bid ([\d.]+) on ([a-z0-9-]+)\.alih\.eth$/.exec(memo);
    if (!m || m[3] !== biz) throw new Error(`approval ${approval} is not for ${biz}`);
    // Trust the amount only once the same check the policy runs says the human really approved it.
    if (!(await approvedTopUp(approval, biz, Number(m[2]), POLICY.maxBidUsdc))) throw new Error(`approval ${approval} is not an executed, unused, human-signed top-up`);
    const approved = Number(m[2]);
    if (Math.abs(approved - v.priceUsdc) / v.priceUsdc > 0.02) throw new Error(`valuation moved to ${v.priceUsdc}; approved bid was ${approved}`);
    v.priceUsdc = approved;
  }
  const decision = { agent: 'beli', action: 'bid', biz, ...v, approval, policy: POLICY } as any;
  if (v.share < POLICY.minAuditedShare) decision.note = `only ${(v.share * 100).toFixed(0)}% of claimed revenue is arm's-length; bidding on that part only`;
  const me = privateKeyToAccount(pk('BELI')).address;
  const need = BigInt(Math.round(v.priceUsdc * 1e6));
  const have = await usdcBalance(me);
  // Over the cap the extra USDC comes from the vault, so only the in-cap part is ever swapped for.
  const swapTarget = need < BigInt(POLICY.maxBidUsdc * 1e6) ? need : BigInt(POLICY.maxBidUsdc * 1e6);
  if (have < swapTarget) {
    const hbar = Number(((swapTarget - have) * 100_000_000n * 103n) / (BigInt(Math.round(v.usdcPerHbar * 1e6)) * 100n)) / 1e8;
    const s = await runTool('BELI', TOOLS.swap, { hbar, slippageBps: POLICY.maxSlippageBps });
    decision.swap = s.raw;
  }
  const r = await runTool('BELI', TOOLS.bid, { biz, usdc: v.priceUsdc, approval });
  if (r.raw.status === 'ERROR') {
    if (!String(r.raw.error).includes('blocked by policy') || v.priceUsdc <= POLICY.maxBidUsdc) throw new Error(r.raw.error);
    // Blocked: propose the excess from the 2-of-2 vault. Only a human ScheduleSign releases it.
    const excess = excessOver(v.priceUsdc, POLICY.maxBidUsdc);
    decision.action = 'escalate';
    decision.schedule = await proposeTopUp(excess, topUpMemo(biz, v.priceUsdc, excess));
    decision.note = `bid ${v.priceUsdc} USDC is over the ${POLICY.maxBidUsdc} USDC cap; proposed ${excess} USDC from the vault (schedule ${decision.schedule}), waiting for the human`;
  } else Object.assign(decision, r.raw);
  await log(decision);
  return decision;
}

async function log(d: object) {
  if (TOPICS) await submit(TOPICS.decisions, 'BELI', { v: 1, ...d });
}

if (import.meta.main) {
  const [cmd, biz] = process.argv.slice(2);
  if (cmd === 'value') console.log(await value(biz));
  else if (cmd === 'bid') console.log(await bid(biz, process.argv[4]));
  else console.log('usage: value <biz> | bid <biz>');
  process.exit(0);
}
