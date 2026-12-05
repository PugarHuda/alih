// The buyer's DeFi actions as Hedera Agent Kit tools, so the kit's hook pipeline governs them:
// AlihBuyerPolicy blocks out-of-bounds parameters before anything is signed, and HcsAuditTrailHook
// writes every call and its result to the decisions topic.
import { BaseTool, AbstractPolicy, AgentMode, type Context } from '@hashgraph/hedera-agent-kit';
import { HcsAuditTrailHook } from '@hashgraph/hedera-agent-kit/hooks';
import { z } from 'zod';
import { swapHbarForUsdc } from './saucer.ts';
import { MARKET, marketAbi, bizNode, send, read, approveUsdc, pk } from './alih.ts';
import { payToOf, type Biz } from './directory.ts';
import { paidFetch } from './pay.ts';
import { agent, type Role } from './hedera.ts';
import { TOPICS, submit } from './hcs.ts';
import { approvedTopUp } from './vault.ts';

export const LIMITS = { maxBidUsdc: 10, maxSwapHbar: 10, maxSlippageBps: 100 };
export const TOOLS = { swap: 'alih_swap_hbar_for_usdc_tool', bid: 'alih_bid_tool', pay: 'alih_pay_x402_tool' };

abstract class AlihTool extends BaseTool {
  role: Role;
  constructor(role: Role) { super(); this.role = role; }
  async normalizeParams(params: any) { return params; }
  // coreAction already signed and submitted; there is no second step to build.
  async secondaryAction(result: any) { return result; }
}

class SwapTool extends AlihTool {
  method = TOOLS.swap; name = 'Swap HBAR for USDC (SaucerSwap V2)';
  description = 'Swap HBAR for USDC 0.0.5449 with a TWAP-based minimum output';
  parameters = z.object({ hbar: z.number().positive(), slippageBps: z.number().int().nonnegative() });
  async coreAction(p: { hbar: number; slippageBps: number }) {
    const s = await swapHbarForUsdc(pk(this.role), BigInt(Math.round(p.hbar * 1e8)), p.slippageBps);
    return { raw: { status: 'SUCCESS', tx: s.hash, quotedUsdc: Number(s.quoted) / 1e6, minUsdc: Number(s.min) / 1e6 }, humanMessage: `swapped ${p.hbar} HBAR` };
  }
}

class BidTool extends AlihTool {
  method = TOOLS.bid; name = 'Bid on an alih business';
  description = 'Escrow a USDC bid on the active AlihMarket listing of <biz>.alih.eth';
  parameters = z.object({ biz: z.string(), usdc: z.number().positive(), approval: z.string().optional() });
  async coreAction(p: { biz: string; usdc: number }) {
    const listing = Number(await read(MARKET, marketAbi, 'activeListing', [bizNode(p.biz)])) - 1;
    if (listing < 0) throw new Error(`${p.biz} is not listed`);
    const amount = BigInt(Math.round(p.usdc * 1e6));
    await approveUsdc(this.role, MARKET, amount);
    const r = await send(this.role, MARKET, marketAbi, 'bid', [BigInt(listing), amount]);
    const log = (r.rx as any).logs?.find((l: any) => l.topics?.length === 4);
    return { raw: { status: 'SUCCESS', tx: r.hash, listing, bidId: log ? Number(BigInt(log.topics[1])) : null }, humanMessage: `bid ${p.usdc} USDC on ${p.biz}` };
  }
}

class PayTool extends AlihTool {
  method = TOOLS.pay; name = 'Pay an alih business over x402';
  description = 'Buy one call from <biz>.alih.eth over x402, paying the payTo its name resolves to';
  parameters = z.object({ biz: z.string(), url: z.string().url(), payTo: z.string() });
  async coreAction(p: { biz: string; url: string; payTo: string }) {
    // The policy checked p.payTo against ENS; the server's 402 must ask to be paid exactly there.
    const offer = await fetch(p.url);
    const req = JSON.parse(Buffer.from(offer.headers.get('PAYMENT-REQUIRED') ?? '', 'base64').toString() || '{}');
    const asked = req.accepts?.map((x: any) => x.payTo) ?? [];
    if (!asked.length || asked.some((x: string) => x !== p.payTo)) throw new Error(`402 asks for ${asked.join(',')}, ENS says ${p.payTo}`);
    const r = await paidFetch(this.role, p.url);
    if (!r.tx) throw new Error('no settlement');
    return { raw: { status: 'SUCCESS', tx: r.tx, body: r.body }, humanMessage: `paid ${p.biz}` };
  }
}

/** Code, not a prompt: what the buyer agent may never do, whatever it decides. */
export class AlihBuyerPolicy extends AbstractPolicy {
  name = 'alih-buyer-policy';
  description = `bid <= ${LIMITS.maxBidUsdc} USDC, swap <= ${LIMITS.maxSwapHbar} HBAR at <= ${LIMITS.maxSlippageBps} bps, x402 payTo must equal the live ENS record`;
  relevantTools = Object.values(TOOLS);
  protected async shouldBlockPostParamsNormalization({ normalisedParams: p }: any, method: string) {
    if (method === TOOLS.bid) {
      if (!(p.usdc > 0)) return true;
      if (p.usdc <= LIMITS.maxBidUsdc) return false;
      // Over the cap only with a human-approved top-up from the 2-of-2 vault covering the excess.
      return !(p.approval && (await approvedTopUp(p.approval, p.usdc - LIMITS.maxBidUsdc)));
    }
    if (method === TOOLS.swap) return !(p.hbar > 0 && p.hbar <= LIMITS.maxSwapHbar && p.slippageBps <= LIMITS.maxSlippageBps);
    if (method === TOOLS.pay) return p.payTo !== (await payToOf(p.biz as Biz));
    return false;
  }
}

/** Run one of the buyer's tools through the kit's pipeline (policy + HCS audit trail). */
export async function runTool(role: Role, method: string, params: any) {
  const tools = { [TOOLS.swap]: SwapTool, [TOOLS.bid]: BidTool, [TOOLS.pay]: PayTool };
  const tool = new tools[method](role);
  const a = agent(role);
  const hooks: any[] = [new AlihBuyerPolicy()];
  if (TOPICS) hooks.push(new HcsAuditTrailHook(Object.values(TOOLS), TOPICS.decisions, a.client));
  const context: Context = { accountId: a.id.toString(), mode: AgentMode.AUTONOMOUS, hooks };
  try {
    const out = await tool.execute(a.client, context, params);
    // The kit's audit hook records successful calls only; a refusal is a decision too.
    const err = out?.raw?.status === 'ERROR' ? String(out.raw.error) : '';
    if (err.includes('blocked by policy') && TOPICS) await submit(TOPICS.decisions, role, { v: 1, agent: role.toLowerCase(), action: 'blocked', tool: method, params, policy: 'alih-buyer-policy', reason: err });
    return out;
  } finally {
    a.client.close();
  }
}
