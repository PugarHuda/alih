// alih's own books, read back from the HCS ledger and split the way alih audits anyone else:
// money from the builder's own accounts is the builder paying itself, never outside revenue.
import H from '../../deployments/hedera-testnet.json' with { type: 'json' };
import { readTopic, TOPICS } from './hcs.ts';

export const BUILDER: Record<string, string> = (H as any).builderAccounts.accounts;
// An unknown counterparty counts against us: only a named outside account is outside money.
export const counterparty = (account?: string | null) => (account && !BUILDER[account] ? 'outside' : 'builder');

export type Books = {
  topic: string;
  revenue: { outside: number; builder: number; outsidePayers: string[] };
  cost: { outside: number; builder: number; outsidePayees: string[] };
  rows: number;
};

/** Tinybar totals over every ledger line; HBAR lines only (the ledger records HBAR). */
export async function books(): Promise<Books | null> {
  if (!TOPICS) return null;
  const b: Books = { topic: TOPICS.ledger, revenue: { outside: 0, builder: 0, outsidePayers: [] }, cost: { outside: 0, builder: 0, outsidePayees: [] }, rows: 0 };
  for (const { msg } of await readTopic(TOPICS.ledger)) {
    if (msg?.asset !== 'HBAR' || !['revenue', 'cost'].includes(msg.kind)) continue;
    b.rows++;
    const who = msg.kind === 'revenue' ? msg.payer : msg.payee;
    const side = counterparty(who) as 'outside' | 'builder';
    const t = Number(msg.tinybar) || 0;
    if (msg.kind === 'revenue') { b.revenue[side] += t; if (side === 'outside' && !b.revenue.outsidePayers.includes(who)) b.revenue.outsidePayers.push(who); }
    else { b.cost[side] += t; if (side === 'outside' && !b.cost.outsidePayees.includes(who)) b.cost.outsidePayees.push(who); }
  }
  return b;
}
