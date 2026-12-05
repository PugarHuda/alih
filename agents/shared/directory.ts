// Where a business is paid and what it discloses: read live from <biz>.alih.eth on every call, never
// cached. When a business changes hands, the next payment follows the name.
import './hedera.ts';
import { payTo, disclosed } from './ens.ts';

export const BUSINESSES = ['kopi', 'ramai'] as const;
export type Biz = (typeof BUSINESSES)[number];

/** ENSIP-31 payment-preference of <biz>.alih.eth, as a Hedera account id. */
export const payToOf = (biz: Biz) => payTo(`${biz}.alih.eth`);

/** The Hedera account the business earns on (its x402 payTo). */
export const accountOf = (biz: string) => payToOf(biz as Biz);

/** ENSIP-28 accounts[296] with a valid consent proof, as Hedera account ids. */
export const disclosedOf = (biz: string) => disclosed(`${biz}.alih.eth`);
