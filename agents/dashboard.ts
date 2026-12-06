// The public page: what each business claims, what the audit could prove, who controls each name now
// (read live from ENS), and the on-chain record of how it got there.
import { sep, textOf, payTo, disclosed } from './shared/ens.ts';
import { parseAbi, namehash, type Hex } from 'viem';
import H from '../deployments/hedera-testnet.json' with { type: 'json' };
import S from '../deployments/sepolia.json' with { type: 'json' };
import V from '../deployments/verdicts.json' with { type: 'json' };
import { books, BUILDER } from './shared/books.ts';
import { history, type Op } from './shared/blox-history.ts';
import M from '../deployments/bazaar-stats.json' with { type: 'json' };
import P from '../deployments/provenue-ramai.json' with { type: 'json' };

const h: any = H, s: any = S, v: any = V;
const esc = (x: unknown) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const short = (x: string) => (x && x.length > 14 ? `${x.slice(0, 6)}…${x.slice(-4)}` : x);
const eth = (tx: string) => `https://sepolia.etherscan.io/tx/${tx}`;
const ethAddr = (a: string) => `https://sepolia.etherscan.io/address/${a}`;
const hash = (tx: string) => `https://hashscan.io/testnet/transaction/${tx}`;
const hashAcct = (a: string) => `https://hashscan.io/testnet/account/${a}`;
const a = (href: string, text: string) => `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(text)}</a>`;
const hbar = (t: number) => (t / 1e8).toLocaleString('en', { maximumFractionDigits: 2 });
// A mirror-style transaction id (payer@seconds.nanos) as HashScan's path form (payer-seconds-nanos).
const hashTxId = (id: string) => `https://hashscan.io/testnet/transaction/${id.replace('@', '-').replace(/\.(\d+)$/, '-$1')}`;
/** A kopi AlihMarket2 sale after its earn-out: the name moved and the next payment followed it. */
function handover(listing: number) {
  const t = (s.bridge ?? []).find((b: any) => b.kind === 'transfer2' && b.biz === 'kopi' && b.hedera?.listing === listing);
  if (!t) return '';
  return ` With the earn-out closed, the reviewers moved kopi.alih.eth to the buyer's Bloxchain account ${a(eth(t.sepoliaTx), 'on Sepolia')}, and the next payment for a brief went to the buyer${t.nextPayment ? ` ${a(hashTxId(t.nextPayment.tx), 'on Hedera')}` : ''}.`;
}
/** Round two: the buyer agent decides on its own, through its policy. */
function round2() {
  const r = h.v2?.round2;
  if (!r?.resolve || !r.beliDecision) return '';
  const d = r.beliDecision, o = d.opinion;
  return `<p>Then the buyer agent bought it back on its own. audit listed kopi with a claim of ${hbar(Number(r.claimTinybar))} HBAR over five minutes. beli audited the seller's account (${d.auditedHbar} of ${d.claimedHbar} HBAR survived), halved the multiple because a single customer paid it, and priced kopi at ${d.priceUsdc} USDC. ${o?.action ? `It bought a second opinion from another team's LLM (${esc(o.by)}, ${a(hashTxId(o.paidTx), 'paid')}), which agreed. ` : ''}Its Agent Kit policy checked the listing lock and the seller's name, and let the bid through. The network settled it, the earn-out found ${hbar(Number(r.verdict.audited))} HBAR of outside revenue, and the ${(Number(r.holdback) / 1e6).toFixed(2)} USDC holdback went back to beli ${a(hash(r.resolve.tx), 'resolve')}.${handover(1)}</p>`;
}
const when = (unix: number | string) => new Date(Number(unix) * 1000).toUTCString().replace(' GMT', ' UTC').slice(5, 22) + ' UTC';
const regAbi = parseAbi(['function businessOf(bytes32 node) view returns (address controller, address agent, address resolver, address[] accounts, bool pruned)']);

async function live(biz: string) {
  const name = `${biz}.alih.eth`;
  const [b, status, pay, disc] = await Promise.all([
    sep.readContract({ address: s.alihRegistry as Hex, abi: regAbi, functionName: 'businessOf', args: [namehash(name)] }),
    textOf(name, 'alih.status').catch(() => ''),
    payTo(name).catch(() => null),
    disclosed(name).catch(() => [] as string[]),
  ]);
  const owner = Object.entries(s.bloxchain).find(([k, x]) => k !== 'owner' && typeof x === 'string' && (x as string).toLowerCase() === b[0].toLowerCase())?.[0];
  return { name, controller: b[0], controlledBy: owner ? `${owner}'s Bloxchain account` : b[0].toLowerCase() === h.humanOwner.evm.toLowerCase() ? 'the human owner (Rabby)' : 'unknown', pruned: b[4] || status === 'pruned', payTo: pay, disclosed: disc };
}

export async function dashboard() {
  const ramai = v['0'].audit;
  const sale = s.bridge?.find((x: any) => x.kind === 'transfer');
  const prune = s.bridge?.find((x: any) => x.kind === 'prune');
  const fb = Object.fromEntries((h.erc8004Feedback ?? []).map((f: any) => [f.biz, f]));
  const [biz, own, ops] = await Promise.all([Promise.all(['kopi', 'ramai', 'audit', 'beli'].map(live)), books().catch((e) => (console.error('books', e), null)),
    history({ kopi: s.bloxchain.kopi, ramai: s.bloxchain.ramai, beli: s.bloxchain.beli, audit: s.bloxchain.audit }, s.bloxchain.owner).catch((e) => (console.error('blox history', e), null as Op[] | null))]);
  const who = (x: string) => x.toLowerCase() === String(s.bloxchain.owner).toLowerCase() ? 'the human owner'
    : (Object.entries<any>(s.businesses).find(([, b]) => String(b.agent).toLowerCase() === x.toLowerCase())?.[0] ?? short(x)) + "'s agent";
  const req = (s.bloxchain.requests ?? [])[0];
  const hijack = (s.bloxchain.requests ?? []).find((r: any) => r.kind === 'setPayTo' && r.cancelTx);
  const max = ramai.claimed;
  const bar = (n: number, cls: string) => `<span class="bar ${cls}" style="--w:${((n / max) * 100).toFixed(2)}%"></span>`;

  const rows = biz.map((b) => `<tr>
    <th scope="row">${esc(b.name)}${b.pruned ? ' <span class="tag pruned">pruned</span>' : ''}</th>
    <td>${a(ethAddr(b.controller), short(b.controller))}<br><small>${esc(b.controlledBy)}</small></td>
    <td>${b.payTo ? a(hashAcct(b.payTo), b.payTo) : '<small>none</small>'}</td>
    <td>${b.disclosed.length ? b.disclosed.map((x) => a(hashAcct(x), x)).join('<br>') : '<small>none</small>'}</td>
    <td class="num">${(() => {
      const k = b.name.split('.')[0], f = fb[k];
      if (!f) return '<small>n/a</small>';
      // One number, four places it can be checked: ERC-8004 reputation and validation on Hedera, EAS on Sepolia, your browser.
      const v = h.erc8004Validation?.rows?.[k], e = Object.values<any>(s.eas?.attestations ?? {}).find((x) => x.biz === k && x.verdictHash === f.verdictHash);
      const proofs = [a(hash(f.tx), 'reputation'), v && a(hash(v.responseTx), 'validation'), e && a(`https://sepolia.easscan.org/attestation/view/${e.uid}`, 'EAS'), k === 'ramai' && a('/verify', 'verify')].filter(Boolean);
      return `${(f.auditedBps / 100).toFixed(0)}%<br><small>${proofs.join(' ')}</small>`;
    })()}</td>
  </tr>`).join('');

  const timeline = [
    { t: v['0'].window.from, txt: 'ramai starts selling briefs over x402 on Hedera. Two wallets it created itself, H1 and H2, keep buying.' },
    { t: v['0'].window.to, txt: `audit.alih.eth traces both wallets back to ramai through their creation records and challenges: ${ramai.payments} payments, ${hbar(ramai.claimed)} HBAR claimed, ${hbar(ramai.audited)} HBAR from outside buyers.`, link: a(hash(v['0'].challengeTx), 'challenge') },
    { t: prune?.hedera.at, txt: "Two of three reviewers re-run the verifier and sign. ramai's bond is slashed, the buyer refunded, the scheduled sale cancelled.", link: prune && a(hash(prune.hedera.tx), 'verdict') },
    { t: sale?.hedera.at, txt: `kopi, which passed its audit, sells to beli for ${sale?.hedera.priceUsdc} USDC. The network itself settles it when the challenge window closes.`, link: sale && a(hash(sale.hedera.tx), 'settlement') },
    { t: null, txt: "The same quorum moves kopi.alih.eth to beli's Bloxchain account, clears kopi's disclosures and repoints payTo. The next x402 payment goes to beli.", link: sale && a(eth(sale.sepoliaTx), 'transfer on Sepolia') },
    { t: null, txt: 'ramai.alih.eth is pruned: its agent loses its records, and the name says so.', link: prune && a(eth(prune.sepoliaTx), 'prune on Sepolia') },
  ];

  const rejected = (s.evidence?.rejected ?? []).map((r: any) => `<li><span>${esc(r.what.replace(/^agent /, "ramai's agent "))}</span> ${a(eth(r.tx), r.reason)}</li>`).join('');

  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>alih: what agent businesses really earn</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 16 16%27%3E%3Crect width=%2716%27 height=%276%27 fill=%27%23B7791F%27/%3E%3Crect y=%2710%27 width=%275%27 height=%276%27 fill=%27%231F7A6D%27/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Public+Sans:wght@400;600;800&display=swap" rel="stylesheet">
<style>
:root{--paper:#EEF1F4;--ink:#1B2733;--real:#1F7A6D;--claim:#B7791F;--slate:#6B7785;--link:#2B4FD8;--rule:#CDD4DC}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:17px/1.55 "Public Sans",system-ui,sans-serif;font-variant-numeric:tabular-nums}
main{max-width:920px;margin:0 auto;padding:56px 24px 80px}
a{color:var(--link)}a:focus-visible{outline:3px solid var(--link);outline-offset:2px}
h1{font-size:clamp(34px,6vw,58px);line-height:1.04;font-weight:800;letter-spacing:-.02em;margin:0 0 28px;max-width:16ch}
h2{font-size:22px;font-weight:800;margin:64px 0 16px}
p{max-width:68ch;overflow-wrap:anywhere}.lede{font-size:19px;color:#3A4756}
.gap{margin:36px 0 12px;display:grid;gap:14px}
.gap div{display:grid;grid-template-columns:9.5em 1fr;align-items:center;gap:16px}
.gap b{font-size:15px;font-weight:600}.gap b span{display:block;font-size:28px;font-weight:800}
.bar{display:block;height:34px;width:var(--w);border-radius:2px}
.bar.claim{background:repeating-linear-gradient(135deg,var(--claim) 0 9px,#C99239 9px 18px)}.bar.real{background:var(--real);min-width:6px}
@media (prefers-reduced-motion:no-preference){.bar{animation:grow 1.1s cubic-bezier(.2,.7,.2,1) both}.bar.real{animation-delay:.5s}@keyframes grow{from{width:0}}}
.caption{font-size:14px;color:var(--slate)}
table{width:100%;border-collapse:collapse;font-size:15px}th,td{text-align:left;padding:12px 10px 12px 0;border-bottom:1px solid var(--rule);vertical-align:top}
thead th{font-weight:600;color:var(--slate);font-size:14px}td.num{font-weight:800}small{color:var(--slate)}
.tag{font-size:12px;font-weight:600;padding:2px 7px;border-radius:9px;background:var(--slate);color:#fff;vertical-align:2px}
.scroll{overflow-x:auto}
ol.tl{list-style:none;counter-reset:s;padding:0;margin:0;border-left:2px solid var(--rule)}
ol.tl li{counter-increment:s;position:relative;padding:0 0 22px 28px}
ol.tl li::before{content:counter(s);position:absolute;left:-13px;top:0;width:24px;height:24px;border-radius:50%;background:var(--ink);color:#fff;font-size:13px;font-weight:600;display:grid;place-items:center}
ol.tl time{display:block;font-size:13px;color:var(--slate)}
ul.no{padding:0;list-style:none}ul.no li{display:flex;flex-wrap:wrap;justify-content:space-between;gap:16px;padding:10px 0;border-bottom:1px solid var(--rule)}
ul.no a{font-weight:600;overflow-wrap:anywhere}
.pending{border-left:4px solid var(--claim);padding:4px 0 4px 16px}
footer{margin-top:72px;font-size:14px;color:var(--slate)}footer p{max-width:none}
@media (max-width:600px){.gap div{grid-template-columns:1fr;gap:4px}body{font-size:16px}}
</style>
<main>
<h1>ramai claimed ${hbar(ramai.claimed)} HBAR in sales. ${hbar(ramai.audited)} HBAR came from real buyers.</h1>
<p class="lede">alih audits AI agent businesses on Hedera before anyone buys them. A sale is the business's ENS name: who controls it, where it gets paid, which wallets it admits it runs.</p>
<div class="gap" role="img" aria-label="ramai: ${hbar(ramai.claimed)} HBAR claimed, ${hbar(ramai.audited)} HBAR audited">
  <div><b>claimed<span>${hbar(ramai.claimed)} HBAR</span></b>${bar(ramai.claimed, 'claim')}</div>
  <div><b>audited<span>${hbar(ramai.audited)} HBAR</span></b>${bar(ramai.audited, 'real')}</div>
</div>
<p class="caption">${ramai.payments} x402 payments to ${a(hashAcct(ramai.business), ramai.business)}. ${ramai.byPayer.filter((p: any) => p.status === 'proven-related').map((p: any) => `${a(hashAcct(p.payer), p.payer)} (${p.count} payments)`).join(' and ')} were created by ramai itself, proven from their creation records on the mirror node. ${a('/verify', 'Re-run this verdict in your browser')}: it reads the mirror node directly and checks the hash the reviewers signed.</p>

<h2>The businesses, read from ENS now</h2>
<p class="caption">The whole <code>alih.eth</code> subtree, with every record and the ENSIP-25 check, is at <a href="/names">/names</a>.</p>
<div class="scroll"><table><thead><tr><th>Name</th><th>Controlled by</th><th>Paid to (Hedera)</th><th>Disclosed accounts</th><th>Audited share</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="caption">Audited share is the ERC-8004 reputation feedback audit.alih.eth posted on Hedera. kopi's 100% is true by the method and still not outside money: its buyers were our own agents, which the chain cannot link (see our own books below).</p>

<h2>How it got here</h2>
<ol class="tl">${timeline.map((x) => `<li>${x.t ? `<time>${esc(when(x.t))}</time>` : ''}${esc(x.txt)} ${x.link ?? ''}</li>`).join('')}</ol>

<h2>What the chain refused</h2>
<p>Each of these was tried on Sepolia against ramai's name, and reverted. Even the human owner has to wait out the lock.</p>
<ul class="no">${rejected}</ul>

${own ? `<h2>Our own books, held to the same rule</h2>
<p>Every line of alih's HCS ledger ${a(`https://hashscan.io/testnet/topic/${own.topic}`, own.topic)}, split by who was on the other side. ${Object.keys(BUILDER).length} accounts are declared as ours in <code>deployments/hedera-testnet.json</code>: payments among them are us paying ourselves.</p>
<div class="scroll"><table><thead><tr><th></th><th>From or to outside agents</th><th>Between our own accounts</th></tr></thead><tbody>
<tr><th scope="row">Revenue</th><td class="num">${hbar(own.revenue.outside)} HBAR</td><td class="num">${hbar(own.revenue.builder)} HBAR</td></tr>
<tr><th scope="row">Costs</th><td class="num">${hbar(own.cost.outside)} HBAR${own.cost.outsidePayees.length ? ` <small>to ${own.cost.outsidePayees.map((x) => a(hashAcct(x), x)).join(', ')}</small>` : ''}</td><td class="num">${hbar(own.cost.builder)} HBAR</td></tr>
<tr><th scope="row">Net</th><td class="num">${hbar(own.revenue.outside - own.cost.outside)} HBAR</td><td class="num">not profit: our own money moving</td></tr>
</tbody></table></div>
<p class="caption">${own.revenue.outside ? `Outside revenue comes from ${own.revenue.outsidePayers.map((x) => a(hashAcct(x), x)).join(', ')}, not one of ours.${own.cost.outside > own.revenue.outside ? " We still spend more on other teams' agents than they pay us." : ''}` : 'No outside agent has paid alih yet. All of our revenue so far is our own demo traffic, and it is booked as such.'}</p>` : ''}

<h2>The wider market, with no names</h2>
<p>We ran the same verifier (alih-2) over every seller listed in the Blocky402 testnet bazaar, ours excluded, for x402 sales settled in HBAR from ${esc(when(M.from))} to ${esc(when(M.to))}. We publish totals only: no team is labelled without its consent.</p>
<div class="scroll"><table><tbody>
<tr><th scope="row">Sellers with sales</th><td class="num">${M.withSales} of ${M.sellers}</td></tr>
<tr><th scope="row">Sales</th><td class="num">${M.sales}, ${hbar(M.gross)} HBAR</td></tr>
<tr><th scope="row">Paid by accounts proven related to the seller (created by it, funded by it, or round-tripped)</th><td class="num">${hbar(M.proven)} HBAR (${(M.provenShare * 100).toFixed(1)}%), at ${M.sellersWithProof} of ${M.withSales} sellers</td></tr>
<tr><th scope="row">Sellers with a single customer</th><td class="num">${M.singleCustomer} of ${M.withSales}</td></tr>
</tbody></table></div>
<p class="caption">A floor, not a ceiling: like our own agents, wallets created from the Hedera portal cannot be linked on chain.</p>

<h2>A second opinion</h2>
<p>We bought an independent audit of ramai from another team's auditor over x402 (${a(hashTxId(P.paidTx), 'payment')}). Its verdict: <b>${esc(P.report.report.result.verdict)}</b>, ${(P.report.report.result.verifiedShareBps / 100).toFixed(0)}% verified external revenue. It flags the same two hidden wallets. Its wider graph also counts the court contract and a SaucerSwap pool as related to ramai; alih treats contracts as counterparties, not owners.</p>

${h.v2?.demo?.resolve ? (() => {
  const d = h.v2.demo, e = d.verdict, price = Number(d.price) / 1e6, held = Number(d.holdback) / 1e6, claim = Number(d.claimTinybar);
  const paid = held * Math.min(Number(e.audited), claim) / claim, [a1, a2] = h.v2.attempts;
  return `<h2>Paid for revenue that keeps coming</h2>
<p>AlihMarket2 holds back part of the price until the business shows the revenue it claimed. beli, which owned kopi after the first sale, listed it again with a claim of ${hbar(claim)} HBAR of outside revenue over a five-minute earn-out. The audit agent bought it for ${price} USDC. With no keeper, the network settled it (HIP-1215) and paid ${price - held} USDC, keeping ${held} USDC back. During the earn-out kopi sold ${e.payments} briefs, both to our own audit agent. Two reviewers ran alih-2 over the window with our own accounts disclosed and signed ${hbar(Number(e.audited))} HBAR of outside revenue: ${paid.toFixed(2)} USDC went to the seller and ${(held - paid).toFixed(2)} USDC back to the buyer ${a(hash(d.resolve.tx), 'resolve')}.${handover(0)}</p>
${round2()}
<p class="caption">The bond had to be at least ${h.v2.params.bondBps / 100}% of the price and stayed locked through the earn-out. A seller cannot list a business it already sold. It took three deployments. Hedera refused two scheduled calls in one transaction (${a(hash(a1.failed.tx), 'NO_SCHEDULING_ALLOWED_AFTER_SCHEDULED_RECURSION')}), so the earn-out default is armed in its own transaction. Then a settle scheduled one second after the deadline ran in a block that started before it and reverted, so schedules now run five seconds late (that run was settled by hand, ${a(hash(a2.manualSettle), 'settle')}).</p>`;
})() : ''}

${s.eas ? `<h2>Every verdict, attested on Sepolia</h2>
<p>audit.alih.eth's key attests each verdict with ${a(`https://sepolia.easscan.org/schema/view/${s.eas.schemaUid}`, 'EAS')}, addressed to the business's controller and carrying its ENS node, the window, claimed and audited revenue and the verdict hash the reviewers signed. Not revocable.</p>
<ul>${Object.entries<any>(s.eas.attestations).map(([k, x]) => `<li>${esc(x.biz)}.alih.eth, ${esc(x.kind)}: ${a(`https://sepolia.easscan.org/attestation/view/${x.uid}`, short(x.uid))}</li>`).join('')}</ul>` : ''}

${req?.approveTx ? `<h2>Approved by the owner, after the lock</h2>
<div class="pending"><p>ramai's agent asked to remove ${esc(req.what.match(/\((.*)\)/)?.[1] ?? '')} from its disclosures ${a(eth(req.tx), 'request')}. The owner's early approve was refused (BeforeReleaseTime, above). Once the one-day lock ended, the human owner approved it from their wallet ${a(eth(req.approveTx), 'approve')}, and the Bloxchain account ran the removal.</p></div>` : req ? `<h2>Waiting for the owner</h2>
<div class="pending"><p>ramai's agent asked to remove ${esc(req.what.match(/\((.*)\)/)?.[1] ?? '')} from its disclosures ${a(eth(req.tx), 'request')}. Its Bloxchain account holds the request for a day. Only the human owner can approve it, from ${esc(when(req.releaseTime))}.</p></div>` : ''}

${ops?.length ? `<h2>Every operation, read from the accounts</h2>
<p>Each Bloxchain account keeps its own record of what was asked of it and how it ended. This table reads them live (<code>getTransaction</code>, id by id). Calls the guard refused never become records: they revert, and are listed above.</p>
<div class="scroll"><table><thead><tr><th>Account</th><th class="num">#</th><th>Operation</th><th>Path</th><th>Asked by</th><th>Outcome</th></tr></thead><tbody>
${ops.map((o) => `<tr><td>${a(ethAddr(o.account), o.label)}</td><td class="num">${o.txId}</td><td>${esc(o.what)}</td><td>${o.timeLocked ? 'time-locked request' : 'signed, then broadcast'}</td><td>${esc(who(o.requester))}</td><td>${esc(o.status)}</td></tr>`).join('')}
</tbody></table></div>` : ''}

${hijack ? `<h2>A stolen key, cancelled by the owner</h2>
<div class="pending"><p>To show what a stolen agent key can do, beli's agent key asked to point ${esc(hijack.name)}.alih.eth's payments at 0x…dEaD ${a(eth(hijack.tx), 'request')}. It can only ask: the change waits a day behind beli's Bloxchain account. The human owner cancelled it from their wallet the same evening ${a(eth(hijack.cancelTx), 'cancel')}, and ${esc(hijack.name)}'s payment address never changed.</p></div>` : ''}
${s.treasury ? `<h2>Spending money with limits</h2>
<div class="pending"><p>beli's Bloxchain account governs a test-USDC treasury ${a(`https://sepolia.etherscan.io/address/${s.treasury.address}`, short(s.treasury.address))}. Its agent signs <code>pay</code> and the broadcaster submits; the treasury itself caps each payment at ${s.treasury.cap / 1e6} USDC and pays only an allowlisted payee. ${(s.treasury.payments ?? []).map((p: any) => `Paid ${p.amount} USDC ${a(eth(p.tx), 'tx')}. `).join('')}A 5 USDC payment was refused. The accounts that control live names also have a recovery wallet separate from the owner's ${s.bloxchain.setup?.audit?.recovery ? a(eth(s.bloxchain.setup.audit.recovery), 'audit') : ''} ${s.bloxchain.setup?.beli?.recovery ? a(eth(s.bloxchain.setup.beli.recovery), 'beli') : ''}.</p></div>` : ''}
${s.liveName ? `<h2>The audit, live on ENS</h2>
<div class="pending"><p>Look up kopi.live.alih.eth in ${a('https://sepolia.app.ens.domains/kopi.live.alih.eth', 'the ENS app')}: its description, alias, avatar and <code>alih.audited</code> are answered over CCIP-read from the Hedera mirror node when asked, signed by the attestation key and checked on chain by ${a(`https://sepolia.etherscan.io/address/${s.liveResolver}`, 'the resolver')}. Its address follows kopi.alih.eth to its owner since the sale.</p></div>` : ''}

<footer><p>Hedera testnet: AlihCourt ${a(`https://hashscan.io/testnet/contract/${h.contracts.AlihCourt}`, short(h.contracts.AlihCourt))}, AlihMarket ${a(`https://hashscan.io/testnet/contract/${h.contracts.AlihMarket}`, short(h.contracts.AlihMarket))}${h.v2?.ids ? `, AlihMarket2 ${a(`https://hashscan.io/testnet/contract/${h.v2.ids.AlihMarket2}`, h.v2.ids.AlihMarket2)}` : ""}. Sepolia: AlihRegistry ${a(ethAddr(s.alihRegistry), short(s.alihRegistry))}. Buy a brief: <code>GET /kopi/v1/brief</code> (x402, 0.1 HBAR). Audit any Hedera account: <code>GET /audit/v1/pnl?account=0.0.N</code> (x402, 0.05 HBAR), check a signed verdict in your own browser on ${a('/verify', '/verify')}, or try it free on ${a('/audit/try?biz=ramai', 'ramai')} and ${a('/audit/try?biz=kopi', 'kopi')}. Discovery: ${a('/.well-known/ucp', 'UCP profile')}, ${a('https://api.testnet.blocky402.com/discovery/resources', 'Blocky402 bazaar')}. ${a('https://github.com/PugarHuda/alih', 'Source')}.</p></footer>
</main></html>`;
}
