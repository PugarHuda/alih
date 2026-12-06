// The product each alih business sells: an HBAR risk brief, per call over x402 on Hedera.
// Every settled payment is appended to the HCS ledger by the business that earned it.
//
//   node agents/service.ts            (port 4021)
import express from 'express';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { timingSafeEqual } from 'node:crypto';
import { put } from '@vercel/blob';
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
import { payTo, disclosed, textOf, erc7930, sep } from './shared/ens.ts';
import SEPOLIA from '../deployments/sepolia.json' with { type: 'json' };
import { IDENTITY } from './shared/erc8004.ts';
import { read } from './shared/alih.ts';
import { parseAbi, decodeFunctionData, encodeAbiParameters, keccak256, encodePacked, hexToBytes, type Hex } from 'viem';
import HEDERA from '../deployments/hedera-testnet.json' with { type: 'json' };
import { audit, mirror, hashOf } from '../verifier/pnl.ts';
import { SOURCE as VERIFIER_JS } from '../verifier/pnl.browser.ts';
import { verifyPage } from './verify-page.ts';
import { recordPage } from './record-page.ts';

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
    volatility: await input(ORACLE7), divergence: await input(SPREAD), oracleGap: await input(SPREAD_HBAR),
    sources: ['hedera mainnet mirror /network/exchangerate', 'saucerswap mainnet WHBAR 0.0.1456986', `${ORACLE7.name} (x402, bought by the seller)`, `${SPREAD.name} (x402, bought by the seller)`, `${SPREAD_HBAR.name} ${SPREAD_HBAR.what} (x402, bought by the seller)`], at: rate.timestamp };
}

// Inputs bought from other teams' agents over x402, 0.01 HBAR each, both logged as costs on the HCS ledger:
// oracle7.lien.eth's last-hour HBAR-USD snapshot, and Spread's SaucerSwap-vs-Uniswap divergence for ETH and
// BTC (market stress across venues). Neither ENS name has a payment record, so payTo is pinned to the account
// each publishes. ponytail: one purchase per input per 10 minutes per instance; the brief still answers if
// either is down.
type Input = { name: string; what: string; url: string; payTo: string; tinybar: bigint };
const ORACLE7: Input = { name: 'oracle7.lien.eth', what: 'HBAR-USD', url: 'https://oracle7-production.up.railway.app/quote/HBAR-USD', payTo: '0.0.11716440', tinybar: 1_000_000n };
const SPREAD: Input = { name: 'Spread', what: 'cross-venue divergence', url: 'https://spread-agent.vercel.app/signal/divergence', payTo: '0.0.11695211', tinybar: 1_000_000n };
// Built by Spread on our request: SaucerSwap's USDC/HBAR pool against Chainlink's HBAR/USD feed, a third source.
const SPREAD_HBAR: Input = { name: 'Spread', what: 'HBAR pool vs Chainlink', url: 'https://spread-agent.vercel.app/signal/hbar', payTo: '0.0.11695211', tinybar: 1_000_000n };
const bought = new Map<string, { at: number; value: Promise<any> }>();
function input(i: Input) {
  if (!process.env.KOPI_PRIVATE_KEY) return null;
  // The slot is taken before paying, so concurrent briefs share one purchase per window.
  let b = bought.get(i.url);
  if (!b || Date.now() - b.at >= 600_000) bought.set(i.url, (b = { at: Date.now(), value: buy(i) }));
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

// The same audit over A2A (JSON-RPC message/send), for agents that discover skills from an agent card.
routes['POST /a2a'] = { ...(routes['GET /audit/v1/pnl'] as any), description: 'audit.alih.eth over A2A: message/send with a Hedera account or ENS name in the text', resource: `${ORIGIN}/a2a`, extensions: undefined } as any;

// Ledger: once the facilitator has settled, the business records the revenue it just earned.
app.use((req, res, next) => {
  const biz = req.path === '/a2a' ? 'audit' : req.path.split('/')[1];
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
// A2A request: refused before the paywall unless it is a message/send naming one account or ENS name.
app.post('/a2a', express.json({ limit: '16kb' }), (req, res, next) => {
  const { jsonrpc, id, method, params } = req.body ?? {};
  const text = (params?.message?.parts ?? []).filter((p: any) => p?.kind === 'text').map((p: any) => String(p.text)).join(' ');
  const target = a2aTarget(text);
  if (jsonrpc !== '2.0' || method !== 'message/send' || !target) return res.status(400).json({ jsonrpc: '2.0', id: id ?? null, error: { code: -32602, message: 'send message/send with a Hedera account (0.0.N) or an ENS name in a text part; optional "days 1-7"' } });
  res.locals.a2a = { id, target, contextId: params.message.contextId };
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
// Teleprompter for the demo narration: records in the browser, uploads nothing.
app.get('/record', (_req, res) => res.type('html').send(recordPage()));
// A take sent from /record: on this machine it lands in docs/video/narration/; on Vercel (a phone has no
// localhost) it goes to the project's private Blob store under narration/, for scripts/pull-narration.ts.
// Allowed from this machine (loopback socket, localhost Host, same-host Origin: no DNS rebinding), or from
// anywhere with the per-deployment RECORD_TOKEN, which only the owner's link carries.
const LOCAL_HOSTS = ['localhost:4021', '127.0.0.1:4021'];
const fromHere = (req: express.Request) => !process.env.VERCEL && ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '')
  && LOCAL_HOSTS.includes(req.headers.host ?? '') && (!req.headers.origin || LOCAL_HOSTS.map((h) => `http://${h}`).includes(req.headers.origin));
const tokenOk = (req: express.Request) => {
  const want = process.env.RECORD_TOKEN, got = String(req.headers['x-record-token'] ?? '');
  return !!want && got.length === want.length && timingSafeEqual(Buffer.from(got), Buffer.from(want));
};
const canSend = (req: express.Request) => fromHere(req) || tokenOk(req);
const EXT: Record<string, string> = { 'audio/mp4': 'm4a', 'audio/aac': 'm4a', 'audio/x-m4a': 'm4a', 'audio/webm': 'webm', 'audio/wav': 'wav', 'audio/mpeg': 'mp3' };
app.get('/record/can-send', (req, res) => res.status(canSend(req) ? 204 : 404).end());
// 4 MB keeps a take under Vercel's request body limit; a minute of speech is far smaller.
app.post('/record/take/:n', express.raw({ type: 'audio/*', limit: '4mb' }), async (req, res) => {
  const n = req.params.n, ext = EXT[String(req.headers['content-type']).split(';')[0]];
  if (!canSend(req)) return res.status(404).end();
  if (!/^(0[1-9]|10)$/.test(n) || !ext || !Buffer.isBuffer(req.body) || !req.body.length) return res.status(400).json({ error: 'take 01-10, an audio body' });
  try {
    if (process.env.VERCEL) {
      const b = await put(`narration/${n}.${ext}`, req.body, { access: 'private', allowOverwrite: true, contentType: String(req.headers['content-type']) });
      return res.json({ saved: b.pathname, bytes: req.body.length });
    }
    const dir = new URL('../docs/video/narration/', import.meta.url);
    mkdirSync(dir, { recursive: true });
    for (const e of new Set(Object.values(EXT))) rmSync(new URL(`${n}.${e}`, dir), { force: true }); // one file per take
    writeFileSync(new URL(`${n}.${ext}`, dir), req.body);
    res.json({ saved: `docs/video/narration/${n}.${ext}`, bytes: req.body.length });
  } catch (e) {
    console.error('record take', e);
    res.status(502).json({ error: 'could not save the take' });
  }
});
// Free: what an agent's ENSv2 name says about where it is paid (ENSIP-31) and which accounts it admits it runs
// (ENSIP-28, consent checked on chain when written), read through UniversalResolverV2. /verify uses it to audit
// any ENS-named agent in the browser with its disclosures applied. Cached five minutes per name.
const ensSeen = new Map<string, { at: number; out: Promise<any> }>();
const AGENT_IDS: Record<string, number> = Object.fromEntries(Object.entries<any>((HEDERA as any).erc8004 ?? {}).filter(([, v]) => v?.agentId).map(([k, v]) => [`${k}.alih.eth`, v.agentId]));
const tokenUriAbi = parseAbi(['function tokenURI(uint256 tokenId) view returns (string)']);
/** ENSIP-25 both ways: the name carries agent-registration[registry][id], and the ERC-8004 registration names it back. */
async function ensip25(name: string, agentId: number) {
  const key = `agent-registration[${erc7930(296, IDENTITY)}][${agentId}]`;
  const [ensSide, uri] = await Promise.all([textOf(name, key).catch(() => ''), read(IDENTITY, tokenUriAbi, 'tokenURI', [BigInt(agentId)]).catch(() => '')]);
  let back = false;
  if (typeof uri === 'string' && uri.startsWith('data:application/json;base64,')) {
    try { back = (JSON.parse(Buffer.from(uri.slice(29), 'base64').toString()).services ?? []).some((x: any) => x.name === 'ENS' && String(x.endpoint).toLowerCase() === name); } catch {}
  }
  return { agentId, registry: `eip155:296:${IDENTITY}`, nameCarriesRecord: !!ensSide, registrationNamesThisName: back, verified: !!ensSide && back };
}
app.get('/ens/:name', async (req, res) => {
  const name = String(req.params.name).toLowerCase();
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)*\.eth$/.test(name) || name.length > 100) return res.status(400).json({ error: 'give an ENS name like kopi.alih.eth' });
  const asked = Number(req.query.agentId);
  const agentId = Number.isInteger(asked) && asked > 0 && asked < 1e9 ? asked : AGENT_IDS[name];
  const key = `${name}#${agentId ?? ''}`;
  let e = ensSeen.get(key);
  if (!e || Date.now() - e.at > 300_000) {
    e = { at: Date.now(), out: (async () => ({ name, hederaAccount: await payTo(name), disclosed: await disclosed(name),
      ensip25: agentId ? await ensip25(name, agentId) : null, read: 'UniversalResolverV2 on Sepolia; ERC-8004 identity on Hedera testnet' }))() };
    e.out.catch(() => ensSeen.delete(key));
    ensSeen.set(key, e);
  }
  try { res.json(await e.out); } catch (err: any) {
    // Only our own, known-safe messages go back; anything else (an RPC error may carry a URL) is logged here.
    const m = String(err?.message ?? '');
    if (!/ has no payment-preference$| is paid on chain \d+, not Hedera testnet$/.test(m)) console.error('ens', err);
    res.status(404).json({ error: /has no payment-preference|is paid on chain/.test(m) ? m.slice(0, 120) : 'could not read that ENS name' });
  }
});
// Free: the alih.eth subtree as a directory, every record read live from ENSv2 (and ENSIP-25 checked against
// ERC-8004 on Hedera). Cached five minutes.
const bizAbi = parseAbi(['function businessOf(bytes32 node) view returns (address controller, address agent, address resolver, address[] accounts, bool pruned)']);
const escH = (x: unknown) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
// An agent may write its own endpoint record, so only an https URL becomes a link.
const isHttps = (u: string) => { try { return new URL(u).protocol === 'https:'; } catch { return false; } };
let namesCache: { at: number; out: Promise<string> } | null = null;
let namesGood: string | null = null;
async function namesPage() {
  const S: any = SEPOLIA;
  const rows = await Promise.all(Object.entries<any>(S.businesses).map(async ([label, b]) => {
    const name = `${label}.alih.eth`;
    const [biz, pay, disc, ctx, web, status, e25] = await Promise.all([
      sep.readContract({ address: S.alihRegistry, abi: bizAbi, functionName: 'businessOf', args: [b.node] }).catch(() => null) as Promise<any>,
      payTo(name).catch(() => null), disclosed(name).catch(() => [] as string[]), textOf(name, 'agent-context').catch(() => ''),
      textOf(name, 'agent-endpoint[web]').catch(() => ''), textOf(name, 'alih.status').catch(() => ''),
      AGENT_IDS[name] ? ensip25(name, AGENT_IDS[name]).catch(() => null) : Promise.resolve(null),
    ].map((p, i) => Promise.race([p, new Promise((r) => setTimeout(() => r(([null, null, [], '', '', '', null] as any[])[i]), 10_000))]))) as any[]; // ponytail: a slow read shows as empty, not a 503
    const ctl = biz?.[0] ?? '';
    const ctlLabel = Object.entries<any>(S.bloxchain).find(([k, x]) => k !== 'owner' && typeof x === 'string' && x.toLowerCase() === String(ctl).toLowerCase())?.[0];
    return `<tr><td><b>${escH(name)}</b>${status === 'pruned' || biz?.[4] ? ' <span class="tag">pruned</span>' : ''}<br><small>${escH(ctx)}</small></td>
<td><a href="https://sepolia.etherscan.io/address/${escH(ctl)}" target="_blank" rel="noopener">${escH(String(ctl).slice(0, 6) + '…' + String(ctl).slice(-4))}</a><br><small>${ctlLabel ? escH(ctlLabel) + "'s Bloxchain account" : 'the human owner'}</small></td>
<td>${pay ? `<a href="https://hashscan.io/testnet/account/${escH(pay)}" target="_blank" rel="noopener">${escH(pay)}</a>` : 'none'}</td>
<td>${disc.length ? disc.map(escH).join('<br>') : 'none'}</td>
<td>${web ? (isHttps(web) ? `<a href="${escH(web)}" target="_blank" rel="noopener">${escH(web.replace(/^https:\/\//, ''))}</a>` : escH(web)) : ''}</td>
<td>${e25 ? (e25.verified ? `verified with ERC-8004 #${e25.agentId}` : 'not verified') : 'n/a'}</td></tr>`;
  }));
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>alih.eth: the directory</title>
<link href="https://fonts.googleapis.com/css2?family=Public+Sans:wght@400;600;800&display=swap" rel="stylesheet">
<style>:root{--paper:#EEF1F4;--ink:#1B2733;--slate:#6B7785;--rule:#CDD4DC;--link:#2B4FD8}*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.5 "Public Sans",system-ui,sans-serif}
main{max-width:1100px;margin:0 auto;padding:48px 24px 80px}h1{font-size:clamp(30px,5vw,44px);line-height:1.05;margin:0 0 14px;font-weight:800}p{max-width:70ch}a{color:var(--link)}
.scroll{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:15px;margin-top:20px}th,td{text-align:left;vertical-align:top;padding:10px 8px;border-bottom:1px solid var(--rule)}th{font-size:13px;color:var(--slate);font-weight:600}
small{color:var(--slate)}.tag{font-size:12px;background:var(--slate);color:#fff;border-radius:4px;padding:1px 6px}</style>
<main><p><a href="/">← alih</a></p><h1>The alih.eth directory</h1>
<p>Every business under <code>alih.eth</code> on ENSv2 (Sepolia), read live: who controls the name, where it is paid (ENSIP-31, read again on every x402 call), the accounts it admits it runs (ENSIP-28, each with a signed consent), its endpoint (ENSIP-26), and whether its ERC-8004 identity on Hedera and its name point at each other (ENSIP-25). Audit any of them by name at <a href="/verify">/verify</a>.</p>
<div class="scroll"><table><thead><tr><th>Name and context</th><th>Controlled by</th><th>Paid to (Hedera)</th><th>Disclosed accounts</th><th>Endpoint</th><th>ENSIP-25</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>
<p><small>Read ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC through UniversalResolverV2; refreshed every five minutes. JSON per name: <code>/ens/&lt;name&gt;</code>.</small></p></main></html>`;
}
app.get('/names', async (_req, res) => {
  // One build at a time, at most every 5 min; a slow ENS RPC gets 25 s, then the last good page is served.
  if (!namesCache || Date.now() - namesCache.at > 300_000) {
    const c = { at: Date.now(), out: namesPage() };
    namesCache = c;
    c.out.then((html) => { namesGood = html; }, () => { if (namesCache === c) namesCache = null; });
  }
  const timeout = new Promise<null>((r) => setTimeout(() => r(null), 25_000));
  const html = await Promise.race([namesCache.out.catch(() => null), timeout]) ?? namesGood;
  if (!html) { if (namesCache && Date.now() - namesCache.at > 25_000) namesCache = null; return res.status(503).type('text').send('could not read the directory from ENS in time; try again'); }
  res.set('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self'").type('html').send(html);
});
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

/** The audit target in an A2A text: an account id or an ENS name, plus an optional window in days. */
export function a2aTarget(text: string) {
  const account = text.match(/\b0\.0\.\d+\b/)?.[0], name = text.toLowerCase().match(/\b[a-z0-9-]+(\.[a-z0-9-]+)*\.eth\b/)?.[0];
  if (!account && !name) return null;
  const days = Math.min(7, Math.max(1, Number(text.match(/\b([1-7])\s*days?\b/i)?.[1] ?? 7)));
  return { account, name: account ? undefined : name, days };
}
app.post('/a2a', async (_req, res) => {
  const { id, target, contextId } = res.locals.a2a;
  try {
    const business = target.account ?? await payTo(target.name);
    const a = await runAudit(business, target.name ? await disclosed(target.name) : [], target.days);
    const summary = `${target.name ?? business}: ${a.claimedHbar} HBAR claimed, ${a.auditedHbar} HBAR audited over ${target.days} day(s), ${a.evidence.length} related payer(s) found. Verdict hash ${a.verdictHash}.`;
    res.json({ jsonrpc: '2.0', id, result: { kind: 'message', role: 'agent', messageId: crypto.randomUUID(), contextId, parts: [{ kind: 'text', text: summary }, { kind: 'data', data: { name: target.name ?? null, ...a } }] } });
  } catch (e) {
    console.error('a2a', e);
    // An error status means x402 does not settle.
    res.status(502).json({ jsonrpc: '2.0', id, error: { code: -32603, message: 'audit could not finish; you were not charged' } });
  }
});
// A2A agent card (protocol 0.3).
app.get('/.well-known/agent-card.json', (_req, res) => res.json({
  protocolVersion: '0.3.0', name: 'audit.alih.eth', version: '1.0.0', url: `${ORIGIN}/a2a`, preferredTransport: 'JSONRPC',
  description: 'Audits the revenue of a Hedera agent from public chain data: payments from accounts the agent created or funded are not revenue unless it disclosed them on its ENS name (ENSIP-28). Paid per call over x402 on Hedera testnet.',
  provider: { organization: 'alih', url: ORIGIN }, documentationUrl: 'https://github.com/PugarHuda/alih',
  capabilities: { streaming: false, pushNotifications: false }, defaultInputModes: ['text/plain'], defaultOutputModes: ['text/plain', 'application/json'],
  securitySchemes: { x402: { type: 'http', scheme: 'x402', description: `x402 exact, hedera:testnet, ${Number(AUDIT_PRICE_TINYBAR) / 1e8} HBAR per call, payee = payment-preference of audit.alih.eth` } },
  skills: [{ id: 'audit', name: 'Audited revenue', description: 'Claimed vs audited HBAR revenue of a Hedera account or ENS-named agent over 1-7 days, the related payers found, and a verdict hash signed by the attestation key.', tags: ['audit', 'revenue', 'hedera', 'ens', 'x402'], examples: ['audit kopi.alih.eth', 'audit 0.0.10388560 over 3 days'] }],
}));

// CCIP-read gateway (ERC-3668) for AlihLiveResolver: `<biz>.live.alih.eth` text records answered from the Hedera
// mirror node at the moment they are asked, signed by the attestation key the resolver checks on chain.
const liveAbi = parseAbi(['function resolve(bytes name, bytes data) view returns (bytes)']);
const recAbi = parseAbi(['function text(bytes32 node, string key) view returns (string)', 'function addr(bytes32 node) view returns (address)']);
const liveRuns = new Map<string, { at: number; out: Promise<any> }>();
const liveAudit = (biz: string) => {
  let t = liveRuns.get(biz);
  if (!t || Date.now() - t.at > 600_000) {
    const name = `${biz}.alih.eth`;
    t = { at: Date.now(), out: (async () => runAudit(await payTo(name), await disclosed(name), 7))() };
    t.out.catch(() => liveRuns.delete(biz));
    liveRuns.set(biz, t);
  }
  return t.out;
};
/** DNS wire format to labels. */
const labelsOf = (wire: Hex) => { const b = hexToBytes(wire), out: string[] = []; for (let i = 0; i < b.length && b[i]; i += b[i] + 1) out.push(new TextDecoder().decode(b.slice(i + 1, i + 1 + b[i]))); return out; };
const PROFILE: Record<string, { alias: string; color: string }> = {
  kopi: { alias: 'kopi: sells an HBAR/USD risk brief over x402', color: '#7a4a2a' }, ramai: { alias: 'ramai: claims revenue it washed through hidden wallets', color: '#2a5d7a' },
  audit: { alias: 'audit: checks revenue claims, sells audits over x402', color: '#3d6b3a' }, beli: { alias: 'beli: buys businesses, priced on audited revenue only', color: '#6b3a5d' },
};
// Avatar for the profile record: the business's initial on its colour, plain SVG.
app.get('/avatar/:file', (req, res) => {
  const biz = String(req.params.file).replace(/\.svg$/, ''), p = PROFILE[biz];
  if (!p) return res.status(404).end();
  res.type('image/svg+xml').set('Cache-Control', 'public, max-age=86400').send(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" rx="48" fill="${p.color}"/><text x="128" y="170" font-family="Georgia,serif" font-size="140" fill="#fff" text-anchor="middle">${biz[0].toUpperCase()}</text></svg>`);
});
export async function liveAnswer(sender: Hex, callData: Hex) {
  const live = (SEPOLIA as any).liveResolver as string | undefined;
  if (!ATTEST || !live || sender.toLowerCase() !== live.toLowerCase()) return { status: 404, body: { message: 'unknown resolver' } };
  const { args } = decodeFunctionData({ abi: liveAbi, data: callData });
  const labels = labelsOf(args[0] as Hex);
  const biz = labels.length === 4 && labels.slice(1).join('.') === 'live.alih.eth' ? labels[0] : '';
  if (!(biz in (SEPOLIA as any).businesses)) return { status: 404, body: { message: 'not a name under live.alih.eth' } };
  const inner = decodeFunctionData({ abi: recAbi, data: args[1] as Hex });
  let result: Hex;
  if (inner.functionName === 'text') {
    const key = String(inner.args[1]), a = await liveAudit(biz);
    const share = a.claimed ? ((a.audited / a.claimed) * 100).toFixed(1) : '0';
    const value: Record<string, string> = {
      'alih.audited': String(a.auditedHbar), 'alih.claimed': String(a.claimedHbar), 'alih.share': share, 'alih.verdict': a.verdictHash,
      'alih.payee': a.business, 'alih.window': `${a.from}-${a.to}`,
      description: `${biz}.alih.eth: ${a.auditedHbar} of ${a.claimedHbar} HBAR audited over the last 7 days, from the Hedera mirror node`,
      url: 'https://alih-sooty.vercel.app/verify',
      // E5: profile records, answered and signed like the audit; the original names' records are left as they are.
      alias: PROFILE[biz]?.alias ?? biz, avatar: `https://alih-sooty.vercel.app/avatar/${biz}.svg`,
      'alih.result': Number(share) >= 99.95 ? 'matches' : 'short',
      'alih.controller': (SEPOLIA as any).businesses[biz].controller,
    };
    result = encodeAbiParameters([{ type: 'string' }], [value[key] ?? '']);
  } else result = encodeAbiParameters([{ type: 'address' }], [(await sep.getEnsAddress({ name: `${biz}.alih.eth` })) ?? '0x0000000000000000000000000000000000000000']); // same as the original name
  const expires = BigInt(Math.floor(Date.now() / 1000) + 300);
  const digest = keccak256(encodePacked(['bytes2', 'address', 'uint64', 'bytes32', 'bytes32'], ['0x1900', live as Hex, expires, keccak256(callData), keccak256(result)]));
  const sig = await ATTEST.sign({ hash: digest });
  return { status: 200, body: { data: encodeAbiParameters([{ type: 'bytes' }, { type: 'uint64' }, { type: 'bytes' }], [result, expires, sig]) } };
}
app.get('/ccip/:sender/:data', async (req, res) => {
  const sender = String(req.params.sender), data = String(req.params.data).replace(/\.json$/, '');
  if (!/^0x[0-9a-fA-F]{40}$/.test(sender) || !/^0x[0-9a-fA-F]{8,4000}$/.test(data)) return res.status(400).json({ message: 'bad request' });
  try { const r = await liveAnswer(sender as Hex, data as Hex); res.status(r.status).set('Access-Control-Allow-Origin', '*').json(r.body); }
  catch (e) { console.error('ccip', e); res.status(502).json({ message: 'could not answer' }); }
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
// Asked for by a buyer's agent: a schema version to pin, a validity window, and per-call evidence it can
// re-check later. The payment tx id is in the PAYMENT-RESPONSE header; the body's hash is in X-Alih-Body-Sha256.
const BRIEF_TTL = 300; // seconds; the network rate moves hourly, the DEX price faster
for (const biz of BUSINESSES) app.get(`/${biz}/v1/brief`, async (req, res) => {
  const b = await brief(), issuedAt = new Date();
  const body = JSON.stringify({ schema: 'alih.brief/1', business: `${biz}.alih.eth`, ...b, issuedAt: issuedAt.toISOString(), validUntil: new Date(+issuedAt + BRIEF_TTL * 1000).toISOString(),
    evidence: { network: 'hedera:testnet', asset: 'HBAR', amountTinybar: PRICE_TINYBAR, payTo: await payToOf(biz), request: `${req.method} ${req.originalUrl}`,
      requestSha256: createHash('sha256').update(`${req.method} ${req.originalUrl}`).digest('hex') } });
  res.set('X-Alih-Body-Sha256', createHash('sha256').update(body).digest('hex')).type('json').send(body);
});

if (import.meta.main) app.listen(4021, () => console.log('alih businesses on :4021'));
