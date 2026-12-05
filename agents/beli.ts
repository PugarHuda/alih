// beli.alih.eth: the buyer. It prices a listed business on AUDITED revenue (its own verifier run, not
// the seller's claim), swaps HBAR for exactly the USDC it needs on SaucerSwap, and bids in escrow.
// Policy is code on the execution path, not a prompt: bid cap, slippage cap, audit must be complete.
//
//   node agents/beli.ts value <biz>
//   node agents/beli.ts bid <biz>
import { privateKeyToAccount } from 'viem/accounts';
import { audit, mirror, hashOf } from '../verifier/pnl.ts';
import { checkedPrice } from './shared/saucer.ts';
import { parseAbiItem, keccak256, toHex } from 'viem';
import { usdcBalance, pk, MARKET, bizNode, read, marketAbi } from './shared/alih.ts';
import { sep } from './shared/ens.ts';
import SEPOLIA from '../deployments/sepolia.json' with { type: 'json' };
import HEDERA from '../deployments/hedera-testnet.json' with { type: 'json' };
import { runTool, TOOLS, LIMITS } from './shared/kit.ts';
import { proposeTopUp, topUpMemo, excessOver, approvedTopUp } from './shared/vault.ts';
import { disclosedOf, accountOf } from './shared/directory.ts';
import { submit, TOPICS } from './shared/hcs.ts';
import { paidFetch, logCost } from './shared/pay.ts';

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
  const a = await audit(mirror(), { business, disclosed, from: SINCE, to: String(Math.floor(Date.now() / 1000)), method: 'alih-2' });
  if (a.unresolved.length) throw new Error(`audit incomplete: ${a.unresolved.join(', ')}`);
  const perHbar = (await checkedPrice()).ref; // 30-min SaucerSwap TWAP, USDC (6dp) per HBAR; spot must agree within 2%
  const auditedHbar = a.audited / 1e8, claimedHbar = a.claimed / 1e8;
  // Revenue from one customer is worth less than the same revenue from many: HHI 2500 or less keeps
  // the full multiple, a single customer (HHI 10000) halves it.
  const c = a.concentration!;
  const concentrationFactor = 1 - Math.min(1, Math.max(0, (c.hhi - 2500) / 7500)) * 0.5;
  const usdc = (auditedHbar * POLICY.multiple * concentrationFactor * Number(perHbar)) / 1e6;
  const share = a.claimed ? a.audited / a.claimed : 0;
  return { biz, business, claimedHbar, auditedHbar, share, usdcPerHbar: Number(perHbar) / 1e6, priceUsdc: Math.floor(usdc * 1e6) / 1e6, auditHash: hashOf(a), method: a.method, evidence: a.evidence.length, concentration: c, concentrationFactor };
}

const MIRROR = 'https://testnet.mirrornode.hedera.com/api/v1';
// The two markets: v1 AlihMarket, v2 AlihMarket2 (earn-out). Same activeListing; different Listed event.
const MARKETS = {
  v1: { address: MARKET as string, listed: keccak256(toHex('Listed(uint256,bytes32,address,uint256)')) },
  v2: { address: (HEDERA as any).v2.AlihMarket2 as string, listed: keccak256(toHex('Listed(uint256,bytes32,address,uint256,uint256,uint256)')) },
};
type Market = keyof typeof MARKETS;

/** Sepolia block at or after unix time `t` (binary search). */
async function blockAt(t: number) {
  let hi = await sep.getBlockNumber(), lo = hi - 200_000n;
  if (Number((await sep.getBlock({ blockNumber: lo })).timestamp) >= t) throw new Error('listing older than the search range');
  while (lo < hi) {
    const mid = (lo + hi) / 2n;
    if (Number((await sep.getBlock({ blockNumber: mid })).timestamp) < t) lo = mid + 1n; else hi = mid;
  }
  return lo;
}

/** Listing lock: what the seller changed on its ENS name since it listed. A business that drops a disclosed
 *  account or moves where it is paid while it is for sale is changing the books the buyer is pricing. */
export async function changedSinceListing(biz: string, market: Market = 'v1') {
  const M = MARKETS[market];
  const node = bizNode(biz);
  if (!(await read(M.address as any, marketAbi, 'activeListing', [node]))) return { listedAt: null, changes: [] };
  const logs = (await (await fetch(`${MIRROR}/contracts/${M.address}/results/logs?topic0=${M.listed}&topic2=${node}&timestamp=gte:${SINCE}&timestamp=lte:${Math.floor(Date.now() / 1000)}&order=desc&limit=1`)).json()).logs ?? [];
  // Listed now but no Listed event found: fail closed rather than skip the check.
  if (!logs.length) throw new Error(`listing lock: ${biz} is listed but its Listed event was not found`);
  const listedAt = Math.floor(Number(logs[0].timestamp));
  const events = ['event Undisclosed(bytes32 indexed node, address indexed account)', 'event PayToSet(bytes32 indexed node, bytes preference)',
    'event Spawned(string label, bytes32 indexed node, address resolver, address controller, address agent)',
    'event ControllerTransferred(bytes32 indexed node, address from, address to, address agent, bytes32 hederaOutcome)'].map((e) => parseAbiItem(e));
  const found = await sep.getLogs({ address: (SEPOLIA as any).alihRegistry, events, args: { node } as any, fromBlock: await blockAt(listedAt) });
  // Creating the name and handing it over after a settled sale set these records too; those are not the seller's edits.
  const lifecycle = new Set(found.filter((l: any) => l.eventName === 'Spawned' || l.eventName === 'ControllerTransferred').map((l) => l.transactionHash));
  const changes = found.filter((l: any) => !lifecycle.has(l.transactionHash) && (l.eventName === 'Undisclosed' || l.eventName === 'PayToSet'));
  return { listedAt, changes: changes.map((l: any) => ({ event: l.eventName, tx: l.transactionHash, block: String(l.blockNumber) })) };
}

export async function bid(biz: string, approval?: string, market: Market = 'v1') {
  const lock = await changedSinceListing(biz, market);
  if (lock.changes.length) {
    const d = { agent: 'beli', action: 'pass', biz, reason: 'listing lock: the seller changed its ENS disclosures or payTo after listing', ...lock };
    await log(d);
    return d;
  }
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
  // A second opinion from an LLM bought over x402 from another team's agent. It may veto or lower the
  // bid, never raise it; if it is unavailable the deterministic valuation stands.
  if (!approval) {
    const o = await opinion(v).catch((e) => ({ error: String(e?.message ?? e).slice(0, 200) }) as any);
    decision.opinion = o;
    if (o?.action === 'pass') { decision.action = 'pass'; await log(decision); return decision; }
    if (o?.maxUsdc > 0 && o.maxUsdc < v.priceUsdc) v.priceUsdc = Math.floor(o.maxUsdc * 1e6) / 1e6;
  }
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
  const r = await runTool('BELI', TOOLS.bid, { biz, usdc: v.priceUsdc, approval, market });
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

const RHIZO = { name: 'rhizo', url: 'https://api.rhizo.reza.dev/v1/chat/completions', payTo: '0.0.11716689', model: 'nvidia/nemotron-3-super-120b' };

/** Ask an LLM for {action, maxUsdc, rationale}, from the valuation numbers only. */
export async function opinion(v: Awaited<ReturnType<typeof value>>) {
  const body = JSON.stringify({ model: RHIZO.model, temperature: 0, max_tokens: 400, messages: [
    { role: 'system', content: 'You review acquisitions of small AI agent businesses. Answer with JSON only: {"action":"bid"|"pass","maxUsdc":number,"rationale":"one or two sentences"}. Never exceed the proposed price.' },
    { role: 'user', content: JSON.stringify({ business: `${v.biz}.alih.eth`, claimedHbar: v.claimedHbar, auditedHbar: v.auditedHbar, auditedShare: v.share, provenRelatedPayers: v.evidence, customers: v.concentration, usdcPerHbar: v.usdcPerHbar, proposedPriceUsdc: v.priceUsdc }) },
  ] });
  const init = { method: 'POST', headers: { 'content-type': 'application/json' }, body };
  // Read the HBAR price from the free 402 first, so the cost booked is exactly what was paid.
  const quote = await fetch(RHIZO.url, init);
  const reqs = JSON.parse(Buffer.from(quote.headers.get('PAYMENT-REQUIRED') ?? '', 'base64').toString() || '{}').accepts ?? [];
  const tinybar = BigInt(reqs.find((r: any) => r.network === 'hedera:testnet' && r.asset === '0.0.0' && r.payTo === RHIZO.payTo)?.amount ?? 0);
  if (!tinybar || tinybar > 20_000_000n) throw new Error(`rhizo price ${tinybar} tinybar is outside 0-0.2 HBAR`);
  const r = await paidFetch('BELI', RHIZO.url, { maxTinybar: tinybar, payTo: RHIZO.payTo, init });
  if (r.tx) await logCost('BELI', 'beli.alih.eth', `${RHIZO.name} LLM opinion`, String(tinybar), r.tx, RHIZO.payTo).catch(() => {});
  const text: string = r.body?.choices?.[0]?.message?.content ?? '';
  const j = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
  return { by: RHIZO.name, model: RHIZO.model, paidTx: r.tx, action: j.action === 'pass' ? 'pass' : 'bid', maxUsdc: Number(j.maxUsdc) || 0, rationale: String(j.rationale ?? '').slice(0, 400) };
}

async function log(d: object) {
  if (TOPICS) await submit(TOPICS.decisions, 'BELI', { v: 1, ...d });
}

if (import.meta.main) {
  const [cmd, biz] = process.argv.slice(2);
  if (cmd === 'value') console.log(await value(biz));
  // node agents/beli.ts bid <biz> [approval 0.0.N] [--v2]
  else if (cmd === 'bid') { const rest = process.argv.slice(4); console.log(await bid(biz, rest.find((x) => /^0\.0\.\d+$/.test(x)), rest.includes('--v2') ? 'v2' : 'v1')); }
  else console.log('usage: value <biz> | bid <biz>');
  process.exit(0);
}
