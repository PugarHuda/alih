// x402 client for the agents: pay a Hedera exact-scheme endpoint in HBAR, return the answer and
// the settlement tx. The payer logs the cost to the HCS ledger when it is an alih business.
import { wrapFetchWithPayment, x402Client, decodePaymentResponseHeader } from '@x402/fetch';
import { ExactHederaScheme } from '@x402/hedera/exact/client';
import { createClientHederaSigner } from '@x402/hedera';
import { keyOf, type Role } from './hedera.ts';
import { submit, TOPICS } from './hcs.ts';
import { counterparty } from './books.ts';
import { FACILITATORS } from '../../verifier/pnl.ts';

const MIRROR = 'https://testnet.mirrornode.hedera.com/api/v1';

/** A failed paid call whose payment may still have settled (a facilitator timeout). Never retry one blindly. */
export class PaymentUncertain extends Error {
  settledTx: string | null;
  constructor(message: string, settledTx: string | null) { super(message); this.settledTx = settledTx; }
}

/** x402 settlements debiting `payer` since `since` (unix seconds), as payer@seconds.nanos. Exported for its test. */
export async function settledSince(payer: string, since: number, get = (u: string) => fetch(u).then((r) => r.json())) {
  const page = await get(`${MIRROR}/transactions?account.id=${payer}&timestamp=gte:${since}&order=asc&limit=25&result=success`);
  return (page.transactions ?? [])
    .filter((t: any) => FACILITATORS.has(t.transaction_id.split('-')[0]) && (t.transfers ?? []).some((x: any) => x.account === payer && x.amount < 0))
    .map((t: any) => `${t.transaction_id.split('-')[0]}@${t.consensus_timestamp}`);
}

/** `payTo`, when given, is enforced inside the x402 client on the very request that gets paid. */
export async function paidFetch(role: Role, url: string, { maxTinybar = 50_000_000n, init, payTo }: { maxTinybar?: bigint; init?: RequestInit; payTo?: string } = {}) {
  const signer = createClientHederaSigner(process.env[`${role}_ACCOUNT_ID`]!, keyOf(role) as any, { network: 'hedera:testnet' });
  const client = x402Client.fromConfig({
    schemes: [{ network: 'hedera:testnet', client: new ExactHederaScheme(signer) }],
    spendControls: { allowedAssets: [{ network: 'hedera:testnet', asset: '0.0.0', maxAmountPerPayment: String(maxTinybar) }] },
    // HBAR only (the caps are in tinybar), and only to the expected payee when one is given.
    policies: [(_v: number, reqs: any[]) => reqs.filter((r) => r.asset === '0.0.0' && r.network === 'hedera:testnet' && (!payTo || r.payTo === payTo))],
  } as any);
  const since = Math.floor(Date.now() / 1000) - 2;
  const res = await wrapFetchWithPayment(fetch, client)(url, init);
  const header = res.headers.get('PAYMENT-RESPONSE') ?? res.headers.get('X-PAYMENT-RESPONSE');
  const receipt = header ? decodePaymentResponseHeader(header) : null;
  if (!res.ok) {
    const why = `${url} -> ${res.status} ${await res.text()}`;
    // A 5xx after we signed can still mean the facilitator settled it (Blocky402 timed out twice on us while
    // the transfer went through). Look before anyone retries: the mirror node lags a few seconds.
    if (res.status >= 500) {
      await new Promise((r) => setTimeout(r, 8000));
      const settled = await settledSince(process.env[`${role}_ACCOUNT_ID`]!, since).catch(() => null);
      if (settled === null) throw new PaymentUncertain(`${why}; could not check the mirror node, do not retry blindly`, null);
      if (settled.length) throw new PaymentUncertain(`${why}; but ${settled.at(-1)} settled from this account since the call`, settled.at(-1)!);
    }
    throw new Error(why);
  }
  return { body: await res.json(), tx: receipt?.transaction as string | undefined, receipt };
}

/** Log a cost an alih business paid. */
export async function logCost(role: Role, biz: string, item: string, tinybar: string, tx: string, to: string) {
  if (TOPICS) await submit(TOPICS.ledger, role, { v: 1, biz, kind: 'cost', asset: 'HBAR', tinybar, payee: to, counterparty: counterparty(to), tx, item });
}
