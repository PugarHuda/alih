// Where a business is paid. Read fresh on every call, never cached: when a business changes hands
// the next payment must follow the name.
// ponytail: until the ENS records exist this reads the agent accounts from env; ens.ts replaces it.
import './hedera.ts';

export const BUSINESSES = ['kopi', 'ramai'] as const;
export type Biz = (typeof BUSINESSES)[number];

export async function payToOf(biz: Biz): Promise<string> {
  const id = process.env[`${biz.toUpperCase()}_ACCOUNT_ID`];
  if (!id) throw new Error(`no payTo for ${biz}`);
  return id;
}

/** The Hedera account the business earns on (its x402 payTo). */
export const accountOf = (biz: string) => payToOf(biz as Biz);

/** Accounts the business disclosed it operates (ENSIP-28 accounts[296]). Until ENS is live: none. */
export async function disclosedOf(_biz: string): Promise<string[]> {
  return [];
}
