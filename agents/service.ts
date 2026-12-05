// The product each alih business sells: an HBAR risk brief, per call over x402 on Hedera.
// Every settled payment is appended to the HCS ledger by the business that earned it.
//
//   node agents/service.ts            (port 4021)
import express from 'express';
import { existsSync } from 'node:fs';
import { privateKeyToAccount } from 'viem/accounts';
import { HTTPFacilitatorClient, x402ResourceServer } from '@x402/core/server';
import { ExactHederaScheme } from '@x402/hedera/exact/server';
import { paymentMiddleware } from '@x402/express';
import { decodePaymentResponseHeader } from '@x402/fetch';
import { BUSINESSES, payToOf, type Biz } from './shared/directory.ts';
import { submit, TOPICS } from './shared/hcs.ts';
import { waitUntil } from '@vercel/functions';
import { dashboard } from './dashboard.ts';
import { paidFetch, logCost } from './shared/pay.ts';
import { books, counterparty } from './shared/books.ts';
import { payTo, disclosed } from './shared/ens.ts';
import { audit, mirror, hashOf } from '../verifier/pnl.ts';
import { SOURCE as VERIFIER_JS } from '../verifier/pnl.browser.ts';
import { verifyPage } from './verify-page.ts';

const FACILITATOR = process.env.X402_FACILITATOR_URL ?? 'https://api.testnet.blocky402.com';
const ORIGIN = process.env.PUBLIC_ORIGIN ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:4021');
export const PRICE_TINYBAR = '10000000'; // 0.1 HBAR
export const AUDIT_PRICE_TINYBAR = '5000000'; // 0.05 HBAR
if (!process.env.ATTEST_PRIVATE_KEY && existsSync(new URL('../.env.attest', import.meta.url))) process.loadEnvFile(new URL('../.env.attest', import.meta.url));
const ATTEST = process.env.ATTEST_PRIVATE_KEY ? privateKeyToAccount(process.env.ATTEST_PRIVATE_KEY as `0x${string}`) : null;
const MAX_MIRROR_READS = 400; // ramai's whole audit needs far fewer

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
    volatility: await input(ORACLE7), divergence: await input(SPREAD),
    sources: ['hedera mainnet mirror /network/exchangerate', 'saucerswap mainnet WHBAR 0.0.1456986', `${ORACLE7.name} (x402, bought by the seller)`, `${SPREAD.name} (x402, bought by the seller)`], at: rate.timestamp };
}

// Inputs bought from other teams' agents over x402, 0.01 HBAR each, both logged as costs on the HCS ledger:
// oracle7.lien.eth's last-hour HBAR-USD snapshot, and Spread's SaucerSwap-vs-Uniswap divergence for ETH and
// BTC (market stress across venues). Neither ENS name has a payment record, so payTo is pinned to the account
// each publishes. ponytail: one purchase per input per 10 minutes per instance; the brief still answers if
// either is down.
type Input = { name: string; what: string; url: string; payTo: string; tinybar: bigint };
const ORACLE7: Input = { name: 'oracle7.lien.eth', what: 'HBAR-USD', url: 'https://oracle7-production.up.railway.app/quote/HBAR-USD', payTo: '0.0.11716440', tinybar: 1_000_000n };
const SPREAD: Input = { name: 'Spread', what: 'cross-venue divergence', url: 'https://spread-agent.vercel.app/signal/divergence', payTo: '0.0.11695211', tinybar: 1_000_000n };
const bought = new Map<string, { at: number; value: Promise<any> }>();
function input(i: Input) {
  if (!process.env.KOPI_PRIVATE_KEY) return null;
  // The slot is taken before paying, so concurrent briefs share one purchase per window.
  let b = bought.get(i.name);
  if (!b || Date.now() - b.at >= 600_000) bought.set(i.name, (b = { at: Date.now(), value: buy(i) }));
  return b.value;
}
async function buy(i: Input) {
  try {
    const r = await paidFetch('KOPI', i.url, { maxTinybar: i.tinybar, payTo: i.payTo });
    if (r.tx) waitUntil(logCost('KOPI', 'kopi.alih.eth', `${i.name} ${i.what}`, String(i.tinybar), r.tx, i.payTo).catch((e) => console.error('ledger', e)));
    return { from: i.name, ...r.body, paidTx: r.tx };
  } catch (e) {
    console.error(i.name, e);
    return null;
  }
}

const server = new x402ResourceServer(new HTTPFacilitatorClient({ url: FACILITATOR })).register('hedera:*', new ExactHederaScheme({}));

export const app = express();
app.disable('x-powered-by');

const routes = Object.fromEntries(BUSINESSES.map((biz) => [`GET /${biz}/v1/brief`, {
  accepts: [{ scheme: 'exact', network: 'hedera:testnet', price: { asset: '0.0.0', amount: PRICE_TINYBAR }, payTo: () => payToOf(biz) }],
  description: `${biz}.alih.eth: HBAR risk brief`,
  mimeType: 'application/json',
  // Blocky402 lists the resource in its bazaar once it settles a payment that carries this.
  extensions: { bazaar: {
    info: { input: { type: 'http', method: 'GET' }, output: { type: 'json', example: { business: `${biz}.alih.eth`, pair: 'HBAR/USD', networkRate: 0.0443, dexPrice: 0.0433, dexGap: -0.022, nextMove: -0.01, risk: 'medium' } } },
    schema: { $schema: 'https://json-schema.org/draft/2020-12/schema', type: 'object', required: ['input'], properties: { input: { type: 'object', required: ['type', 'method'], properties: { type: { const: 'http' }, method: { const: 'GET' } } } } },
  } },
  resource: `${ORIGIN}/${biz}/v1/brief`,
}]));
// audit.alih.eth sells the verifier itself: audited revenue of any Hedera account or ENS-named agent.
routes['GET /audit/v1/pnl'] = {
  accepts: [{ scheme: 'exact', network: 'hedera:testnet', price: { asset: '0.0.0', amount: AUDIT_PRICE_TINYBAR }, payTo: () => payTo('audit.alih.eth') }],
  description: 'audit.alih.eth: audited revenue of a Hedera account; payments from accounts it created or funded are excluded',
  mimeType: 'application/json',
  extensions: { bazaar: {
    info: { input: { type: 'http', method: 'GET', queryParams: { account: '0.0.12345', name: 'optional ENS name; its ENSIP-28 accounts count as disclosed', days: '1-7, default 7' } },
      output: { type: 'json', example: { business: '0.0.12345', payments: 30, claimedHbar: 3, auditedHbar: 0.3, evidence: [{ type: 'E1', payer: '0.0.67890' }], verdictHash: '0x…' } } },
    schema: { $schema: 'https://json-schema.org/draft/2020-12/schema', type: 'object', required: ['input'], properties: { input: { type: 'object', required: ['type', 'method'], properties: { type: { const: 'http' }, method: { const: 'GET' } } } } },
  } },
  resource: `${ORIGIN}/audit/v1/pnl`,
} as any;

// Ledger: once the facilitator has settled, the business records the revenue it just earned.
app.use((req, res, next) => {
  const biz = req.path.split('/')[1];
  const role = biz.toUpperCase();
  // Only a seller whose key this deployment holds writes its own ledger line.
  if ([...BUSINESSES, 'audit'].includes(biz) && TOPICS && process.env[`${role}_PRIVATE_KEY`]) res.on('finish', () => {
    const header = res.getHeader('PAYMENT-RESPONSE') ?? res.getHeader('X-PAYMENT-RESPONSE');
    if (!header) return;
    const s = decodePaymentResponseHeader(String(header));
    // waitUntil keeps a Vercel function alive until the write lands; locally it is a no-op.
    waitUntil(submit(TOPICS.ledger, role as any, { v: 1, biz: `${biz}.alih.eth`, kind: 'revenue', asset: 'HBAR', tinybar: biz === 'audit' ? AUDIT_PRICE_TINYBAR : PRICE_TINYBAR, payer: s.payer, counterparty: counterparty(s.payer), tx: s.transaction, item: biz === 'audit' ? 'audit' : 'brief' })
      .catch((e) => console.error('ledger', e)));
  });
  next();
});
// Bad input is refused before the paywall, so nobody pays for a 400.
app.get('/audit/v1/pnl', (req, res, next) => {
  const { account, name, days = '7' } = req.query as Record<string, string>;
  if (!/^0\.0\.\d+$/.test(account ?? '') && !/^[a-z0-9-]+(\.[a-z0-9-]+)*\.eth$/.test(name ?? '')) return res.status(400).json({ error: 'give account=0.0.N or name=<ens name>' });
  if (!(Number(days) >= 1 && Number(days) <= 7)) return res.status(400).json({ error: 'days must be 1 to 7' });
  next();
});
app.use(paymentMiddleware(routes as any, server));
// UCP 2026-08-25 business profile. alih sells no shopping checkout, so it declares its own service
// (one REST call) and its payment handler (x402 on Hedera), both named under this deployment's domain.
const HOST = new URL(ORIGIN).hostname.split('.').reverse().join('.');
function ucp(biz?: Biz) {
  const list = biz ? [biz] : [...BUSINESSES];
  return {
    ucp: {
      version: '2026-08-25',
      services: Object.fromEntries(list.map((b) => [`${HOST}.${b}.brief`, [{ version: '2026-08-25', spec: `${ORIGIN}/ucp/brief`, transport: 'rest', endpoint: `${ORIGIN}/${b}/v1/brief`, schema: `${ORIGIN}/ucp/brief.openapi.json` }]])),
      payment_handlers: { [`${HOST}.x402_hedera`]: [{ id: 'x402_hedera', version: '2026-08-25', spec: 'https://x402.org', schema: `${ORIGIN}/ucp/x402_hedera.json`, config: { x402Version: 2, scheme: 'exact', network: 'hedera:testnet', asset: '0.0.0', amount: PRICE_TINYBAR, facilitator: FACILITATOR, payTo: 'ENSIP-31 payment-preference of <biz>.alih.eth, read on every call' } }] },
    },
  };
}
app.get('/.well-known/ucp', (_req, res) => res.json(ucp()));
// A2A-style agent card, so other agents can find what alih sells and how to check its attestations.
app.get('/.well-known/agent.json', (_req, res) => res.json({
  name: 'alih', description: 'Auditable agent revenue, with a bond on the line, so agent businesses can change hands.', url: ORIGIN,
  network: 'hedera:testnet', ens: 'alih.eth', methodology: 'alih-2', attestationSigner: ATTEST?.address ?? null,
  skills: [
    { id: 'audit', method: 'GET', path: '/audit/v1/pnl?account=0.0.N|name=<ens>&days=1-7', price: '0.05 HBAR', payment: 'x402 exact', seller: 'audit.alih.eth' },
    ...BUSINESSES.map((b) => ({ id: `${b}.brief`, method: 'GET', path: `/${b}/v1/brief`, price: '0.1 HBAR', payment: 'x402 exact', seller: `${b}.alih.eth` })),
    { id: 'books', method: 'GET', path: '/books', price: 'free' },
    { id: 'verify', method: 'GET', path: '/verify', price: 'free (runs the verifier in your browser)' },
    { id: 'audit.try', method: 'GET', path: `/audit/try?biz=${BUSINESSES.join('|')}`, price: 'free (our own businesses, cached 10 min)' },
  ],
  topics: TOPICS ?? null, repo: 'https://github.com/PugarHuda/alih',
}));
// Free: re-run a signed verdict in your own browser, against the mirror node, with the verifier's own source.
app.get('/verify', (_req, res) => res.type('html').send(verifyPage()));
app.get('/verify/pnl.js', (_req, res) => res.type('text/javascript').set('Cache-Control', 'public, max-age=300').send(VERIFIER_JS));
// Free: our own P&L from the HCS ledger, outside money and money between our own accounts kept apart.
app.get('/books', async (_req, res) => res.json(await books()));
for (const biz of BUSINESSES) app.get(`/${biz}/.well-known/ucp`, (_req, res) => res.json(ucp(biz)));
app.get('/ucp/brief.openapi.json', (_req, res) => res.json({
  openapi: '3.1.0', info: { title: 'alih brief', version: '1' },
  paths: { '/{biz}/v1/brief': { get: { summary: 'HBAR/USD risk brief; pay 0.1 HBAR over x402 (hedera:testnet)', parameters: [{ name: 'biz', in: 'path', required: true, schema: { enum: [...BUSINESSES] } }], responses: { 200: { description: 'brief' }, 402: { description: 'x402 PaymentRequired' } } } } },
}));
app.get('/ucp/x402_hedera.json', (_req, res) => res.json({ $schema: 'https://json-schema.org/draft/2020-12/schema', type: 'object', required: ['x402Version', 'scheme', 'network', 'asset', 'amount'], properties: { x402Version: { const: 2 }, scheme: { const: 'exact' }, network: { type: 'string' }, asset: { type: 'string' }, amount: { type: 'string' }, facilitator: { type: 'string' }, payTo: { type: 'string' } } }));
app.get('/ucp/brief', (_req, res) => res.type('text').send('alih brief: GET /<biz>/v1/brief returns an HBAR/USD risk brief (Hedera network rate vs SaucerSwap). Paid per call over x402 on Hedera testnet; the payee is whatever <biz>.alih.eth names in payment-preference at that moment.'));

// Free: what is for sale here and where each business is paid, read live from ENS.
app.get('/', async (req, res, next) => {
  // Browsers get the dashboard; agents and curl get the JSON directory below.
  if (req.accepts(['json', 'html']) === 'html') return res.type('html').send(await dashboard());
  next();
});
app.get('/', async (_req, res) => {
  const out = await Promise.all(BUSINESSES.map(async (biz) => ({ name: `${biz}.alih.eth`, brief: `${ORIGIN}/${biz}/v1/brief`, price: '0.1 HBAR (x402, hedera:testnet)', payTo: await payToOf(biz).catch((e) => { console.error('payTo', biz, e); return null; }) })));
  res.json({ service: 'alih: agent businesses on Hedera, identities on ENS', businesses: out, audit: { name: 'audit.alih.eth', endpoint: `${ORIGIN}/audit/v1/pnl?account=0.0.N&days=7`, price: '0.05 HBAR (x402, hedera:testnet)' }, repo: 'https://github.com/PugarHuda/alih' });
});
/** One bounded alih-2 run, hashed and signed. */
async function runAudit(business: string, disclosedAccounts: string[], days: number) {
  const to = Math.floor(Date.now() / 1000);
  // Every mirror read checks one deadline and one budget, so an audit that gives up stops working.
  const get = mirror(), deadline = Date.now() + 120_000;
  let reads = 0;
  const bounded = (path: string) => {
    if (Date.now() > deadline || ++reads > MAX_MIRROR_READS) throw new Error('audit over its time or read budget');
    return get(path);
  };
  const a = await audit(bounded, { business, disclosed: disclosedAccounts, from: String(to - days * 86400), to: String(to), method: 'alih-2' });
  const verdictHash = hashOf(a) as `0x${string}`;
  // The attestation key holds no funds and no role: it only signs verdict hashes (EIP-191).
  const attestation = ATTEST ? { signer: ATTEST.address, signature: await ATTEST.signMessage({ message: { raw: verdictHash } }) } : null;
  return { ...a, claimedHbar: a.claimed / 1e8, auditedHbar: a.audited / 1e8, verdictHash, attestation };
}

app.get('/audit/v1/pnl', async (req, res) => {
  const { account, name, days = '7' } = req.query as Record<string, string>;
  try {
    // A name supplies the account (its payment-preference) and the accounts it disclosed (ENSIP-28).
    const business = account ?? await payTo(name);
    // An error status means x402 does not settle: the caller pays only for a finished audit.
    res.json({ name: name ?? null, ...(await runAudit(business, name ? await disclosed(name) : [], Number(days))) });
  } catch (e) {
    console.error('audit', e);
    res.status(502).json({ error: 'audit could not finish; you were not charged' });
  }
});

// Free, our own businesses only, one run per business per 10 minutes: the same audit the paid route sells.
const tried = new Map<string, { at: number; out: Promise<any> }>();
app.get('/audit/try', async (req, res) => {
  const biz = String(req.query.biz ?? '');
  if (!(BUSINESSES as readonly string[]).includes(biz)) return res.status(400).json({ error: `biz must be one of ${BUSINESSES.join(', ')}` });
  let t = tried.get(biz);
  if (!t || Date.now() - t.at > 600_000) {
    const name = `${biz}.alih.eth`;
    t = { at: Date.now(), out: (async () => runAudit(await payTo(name), await disclosed(name), 7))() };
    t.out.catch(() => tried.delete(biz));
    tried.set(biz, t);
  }
  try { res.json({ name: `${biz}.alih.eth`, cachedAt: new Date(t.at).toISOString(), ...(await t.out) }); }
  catch (e) { console.error('audit/try', e); res.status(502).json({ error: 'audit could not finish' }); }
});
for (const biz of BUSINESSES) app.get(`/${biz}/v1/brief`, async (_req, res) => res.json({ business: `${biz}.alih.eth`, ...(await brief()) }));

if (import.meta.main) app.listen(4021, () => console.log('alih businesses on :4021'));
