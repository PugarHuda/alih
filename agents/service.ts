// The product each alih business sells: an HBAR risk brief, per call over x402 on Hedera.
// Every settled payment is appended to the HCS ledger by the business that earned it.
//
//   node agents/service.ts            (port 4021)
import express from 'express';
import { HTTPFacilitatorClient, x402ResourceServer } from '@x402/core/server';
import { ExactHederaScheme } from '@x402/hedera/exact/server';
import { paymentMiddleware } from '@x402/express';
import { decodePaymentResponseHeader } from '@x402/fetch';
import { BUSINESSES, payToOf, type Biz } from './shared/directory.ts';
import { submit, TOPICS } from './shared/hcs.ts';
import { waitUntil } from '@vercel/functions';
import { dashboard } from './dashboard.ts';

const FACILITATOR = process.env.X402_FACILITATOR_URL ?? 'https://api.testnet.blocky402.com';
const ORIGIN = process.env.PUBLIC_ORIGIN ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:4021');
export const PRICE_TINYBAR = '10000000'; // 0.1 HBAR

/**
 * The brief: HBAR/USD from two Hedera mainnet sources that need no key. The network's own exchange
 * rate (set by the council, used to price fees; current and next hour) against the SaucerSwap DEX
 * price. A DEX far from the network rate, or a sharp move into the next rate, means risk.
 * (Pyth Hermes needs a paid key since 26 Aug 2026, so it is not used.)
 */
export async function brief() {
  const [rate, dex] = await Promise.all([
    fetch('https://mainnet.mirrornode.hedera.com/api/v1/network/exchangerate').then((r) => r.json()),
    fetch('https://api.saucerswap.finance/tokens/0.0.1456986').then((r) => r.json()),
  ]);
  const usd = (x: { cent_equivalent: number; hbar_equivalent: number }) => x.cent_equivalent / x.hbar_equivalent / 100;
  const network = usd(rate.current_rate), next = usd(rate.next_rate), dexPrice = Number(dex.priceUsd);
  const dexGap = (dexPrice - network) / network, nextMove = (next - network) / network;
  const worst = Math.max(Math.abs(dexGap), Math.abs(nextMove));
  const risk = worst > 0.03 ? 'high' : worst > 0.01 ? 'medium' : 'low';
  return { pair: 'HBAR/USD', networkRate: network, nextNetworkRate: next, dexPrice, dexGap, nextMove, risk,
    sources: ['hedera mainnet mirror /network/exchangerate', 'saucerswap mainnet WHBAR 0.0.1456986'], at: rate.timestamp };
}

const server = new x402ResourceServer(new HTTPFacilitatorClient({ url: FACILITATOR })).register('hedera:*', new ExactHederaScheme({}));

export const app = express();
app.disable('x-powered-by');

const routes = Object.fromEntries(BUSINESSES.map((biz) => [`GET /${biz}/v1/brief`, {
  accepts: [{ scheme: 'exact', network: 'hedera:testnet', price: { asset: '0.0.0', amount: PRICE_TINYBAR }, payTo: () => payToOf(biz) }],
  description: `${biz}.alih.eth: HBAR risk brief`,
  mimeType: 'application/json',
  resource: `${ORIGIN}/${biz}/v1/brief`,
}]));

// Ledger: once the facilitator has settled, the business records the revenue it just earned.
app.use((req, res, next) => {
  const biz = req.path.split('/')[1] as Biz;
  if (BUSINESSES.includes(biz) && TOPICS) res.on('finish', () => {
    const header = res.getHeader('PAYMENT-RESPONSE') ?? res.getHeader('X-PAYMENT-RESPONSE');
    if (!header) return;
    const s = decodePaymentResponseHeader(String(header));
    // waitUntil keeps a Vercel function alive until the write lands; locally it is a no-op.
    waitUntil(submit(TOPICS.ledger, biz.toUpperCase() as any, { v: 1, biz: `${biz}.alih.eth`, kind: 'revenue', asset: 'HBAR', tinybar: PRICE_TINYBAR, payer: s.payer, tx: s.transaction, item: 'brief' })
      .catch((e) => console.error('ledger', e)));
  });
  next();
});
app.use(paymentMiddleware(routes as any, server));
// Free: what is for sale here and where each business is paid, read live from ENS.
app.get('/', async (req, res, next) => {
  // Browsers get the dashboard; agents and curl get the JSON directory below.
  if (req.accepts(['json', 'html']) === 'html') return res.type('html').send(await dashboard());
  next();
});
app.get('/', async (_req, res) => {
  const out = await Promise.all(BUSINESSES.map(async (biz) => ({ name: `${biz}.alih.eth`, brief: `${ORIGIN}/${biz}/v1/brief`, price: '0.1 HBAR (x402, hedera:testnet)', payTo: await payToOf(biz).catch((e) => { console.error('payTo', biz, e); return null; }) })));
  res.json({ service: 'alih: agent businesses on Hedera, identities on ENS', businesses: out, repo: 'https://github.com/PugarHuda/alih' });
});
for (const biz of BUSINESSES) app.get(`/${biz}/v1/brief`, async (_req, res) => res.json({ business: `${biz}.alih.eth`, ...(await brief()) }));

if (import.meta.main) app.listen(4021, () => console.log('alih businesses on :4021'));
