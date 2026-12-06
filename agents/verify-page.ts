// /verify: re-run a verdict in the reader's own browser. The page loads the verifier (verifier/pnl.ts, types
// stripped: /verify/pnl.js) and reads the Hedera mirror node directly; alih's server is not in the loop.
import H from '../deployments/hedera-testnet.json' with { type: 'json' };
import V from '../deployments/verdicts.json' with { type: 'json' };
import { BUILDER } from './shared/books.ts';

const court = (V as any)['0'];
const e = (H as any).v2?.demo?.verdict;
const e2 = (H as any).v2?.round2?.verdict;
export const PRESETS = [
  { id: 'ramai', label: "ramai's court verdict (challenge 0, proven)", opts: { business: court.audit.business, disclosed: [], from: court.window.from, to: court.window.to }, expect: court.verdictHash,
    signed: 'signed by two of three reviewers on AlihCourt' },
  ...(e ? [{ id: 'kopi-earnout', label: "kopi's earn-out verdict (AlihMarket2)", opts: { business: e.business, disclosed: Object.keys(BUILDER).filter((x) => x !== e.business), from: e.from, to: e.to, method: 'alih-2' }, expect: e.verdictHash,
    signed: 'signed by two of three reviewers on AlihMarket2' }] : []),
  ...(e2 ? [{ id: 'kopi-earnout-2', label: "kopi's second earn-out verdict (beli bought it back)", opts: { business: e2.business, disclosed: Object.keys(BUILDER).filter((x) => x !== e2.business), from: e2.from, to: e2.to, method: 'alih-2' }, expect: e2.verdictHash,
    signed: 'signed by two of three reviewers on AlihMarket2' }] : []),
];

export const verifyPage = () => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>alih: check a verdict yourself</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 16 16%27%3E%3Crect width=%2716%27 height=%276%27 fill=%27%23B7791F%27/%3E%3Crect y=%2710%27 width=%275%27 height=%276%27 fill=%27%231F7A6D%27/%3E%3C/svg%3E">
<link href="https://fonts.googleapis.com/css2?family=Public+Sans:wght@400;600;800&display=swap" rel="stylesheet">
<style>
:root{--paper:#EEF1F4;--ink:#1B2733;--real:#1F7A6D;--claim:#B7791F;--slate:#6B7785;--link:#2B4FD8;--rule:#CDD4DC;--bad:#B3261E}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:17px/1.55 "Public Sans",system-ui,sans-serif;font-variant-numeric:tabular-nums}
main{max-width:920px;margin:0 auto;padding:56px 24px 80px}a{color:var(--link)}
h1{font-size:clamp(32px,5vw,50px);line-height:1.05;font-weight:800;letter-spacing:-.02em;margin:0 0 20px}
h2{font-size:20px;font-weight:800;margin:40px 0 12px}p{max-width:68ch}
fieldset{border:1px solid var(--rule);padding:16px 18px;margin:24px 0}legend{font-weight:600;padding:0 6px}
label{display:block;margin:6px 0}input[type=text],input[type=number]{font:inherit;padding:6px 8px;border:1px solid var(--rule);background:#fff;width:12em}
button{font:inherit;font-weight:600;padding:9px 16px;border:0;background:var(--ink);color:var(--paper);cursor:pointer;margin-top:10px}
button:disabled{opacity:.5;cursor:wait}button:focus-visible,input:focus-visible{outline:3px solid var(--link);outline-offset:2px}
table{border-collapse:collapse;width:100%;font-size:15px}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid var(--rule)}td.num,th.num{text-align:right}
.verdict{font-size:22px;font-weight:800;margin:20px 0 6px}.ok{color:var(--real)}.no{color:var(--bad)}
code,.hash{font-family:ui-monospace,Consolas,monospace;font-size:14px;overflow-wrap:anywhere}
#log{color:var(--slate);font-size:14px;min-height:1.5em}
</style>
<main>
<p><a href="/">← alih</a></p>
<h1>Check a verdict yourself</h1>
<p>This page downloads alih's verifier (<a href="/verify/pnl.js">the same code</a> the reviewers run, with its types stripped) and reads the Hedera mirror node directly from your browser. Nothing goes through our server. If the hash it computes equals the hash the reviewers signed on chain, the verdict says exactly what the public record says.</p>

<form id="f">
<fieldset><legend>A signed verdict</legend>
${PRESETS.map((p, i) => `<label><input type="radio" name="preset" value="${p.id}"${i ? '' : ' checked'}> ${p.label}</label>`).join('')}
<label><input type="radio" name="preset" value="custom"> Any Hedera account or ENS-named agent, alih-2:
 <input type="text" id="acct" placeholder="0.0.12345 or kopi.alih.eth" aria-label="Hedera account or ENS name"> over the last <input type="number" id="days" value="7" min="1" max="7" aria-label="days"> days</label>
<p style="margin:4px 0 0;font-size:14px;color:var(--slate)">For any account, a payer counts as arm's-length unless the chain links it to the business (created by it, funded by it, round-tripped). Your own agents on separate accounts are not linked, so they count until the business discloses them on its ENS name (ENSIP-28). Give an ENS name and its disclosed accounts are applied: this site reads the name through ENS UniversalResolverV2, and the audit runs in your browser.</p>
</fieldset>
<button id="go">Run the verifier in my browser</button>
</form>
<p id="log" role="status" aria-live="polite"></p>
<div id="out"></div>

<script type="module">
for (const id of ['acct', 'days']) for (const ev of ['focus', 'input']) document.getElementById(id).addEventListener(ev, () => { document.querySelector('input[name=preset][value=custom]').checked = true; });
import { audit, mirror, hashOf } from '/verify/pnl.js';
const PRESETS = ${JSON.stringify(PRESETS)};
const $ = (id) => document.getElementById(id);
const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const hbar = (t) => (t / 1e8).toLocaleString('en', { maximumFractionDigits: 4 });
const acct = (a) => '<a href="https://hashscan.io/testnet/account/' + esc(a) + '" target="_blank" rel="noopener">' + esc(a) + '</a>';
$('f').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const choice = new FormData($('f')).get('preset');
  let p = PRESETS.find((x) => x.id === choice);
  let ensNote = '';
  if (choice === 'custom') {
    const a = $('acct').value.trim().toLowerCase();
    let business = a, disclosed = [];
    if (/^[a-z0-9-]+(\\.[a-z0-9-]+)*\\.eth$/.test(a)) {
      // The name's ENSIP-31 payee and ENSIP-28 accounts; the audit itself still runs here, against the mirror node.
      $('log').textContent = 'Reading ' + a + ' from ENS…';
      const r = await fetch('/ens/' + encodeURIComponent(a)).then((x) => x.json()).catch(() => ({ error: 'could not reach ENS' }));
      if (r.error) { $('log').textContent = r.error; $('acct').focus(); return; }
      business = r.hederaAccount; disclosed = r.disclosed;
      const e = r.ensip25;
      ensNote = ' ' + a + ' pays to ' + business + ', discloses ' + disclosed.length + ' account(s)' + (e ? (e.verified ? '; ENSIP-25 verified both ways with ERC-8004 agent #' + e.agentId + ' on Hedera.' : '; ENSIP-25 not verified (name record ' + e.nameCarriesRecord + ', registration names it ' + e.registrationNamesThisName + ').') : '.');
    } else if (!/^0\\.0\\.\\d+$/.test(a)) { $('log').textContent = 'Enter a Hedera account like 0.0.12345 or an ENS name like kopi.alih.eth.'; $('acct').focus(); return; }
    const to = Math.floor(Date.now() / 1000), days = Math.min(7, Math.max(1, Number($('days').value) || 7));
    p = { label: a, opts: { business, disclosed, from: String(to - days * 86400), to: String(to), method: 'alih-2' } };
  }
  $('go').disabled = true; $('out').innerHTML = '';
  let reads = 0; const base = mirror();
  const get = (path) => { reads++; $('log').textContent = 'Reading the mirror node: ' + reads + ' requests'; return base(path); };
  const t0 = performance.now();
  try {
    const a = await audit(get, p.opts);
    const h = hashOf(a), secs = ((performance.now() - t0) / 1000).toFixed(1);
    $('log').textContent = reads + ' mirror-node requests in ' + secs + ' s, all from this browser.' + ensNote;
    const match = p.expect ? (h === p.expect
      ? '<p class="verdict ok">Same hash as the one ' + esc(p.signed) + '.</p>'
      : '<p class="verdict no">Different hash from the one ' + esc(p.signed) + '.</p>') : '';
    $('out').innerHTML = match +
      '<p>Claimed <b>' + hbar(a.claimed) + ' HBAR</b> from ' + a.payments + ' payments to ' + acct(a.business) + '; audited <b>' + hbar(a.audited) + ' HBAR</b> (' + esc(a.method ?? 'alih-1') + ').</p>' +
      '<p>Computed <span class="hash">' + h + '</span>' + (p.expect ? '<br>Signed&nbsp;&nbsp; <span class="hash">' + esc(p.expect) + '</span>' : '') + '</p>' +
      '<h2>Who paid</h2><table><thead><tr><th>Payer</th><th>Payments</th><th class="num">HBAR</th><th>Status</th></tr></thead><tbody>' +
      a.byPayer.map((x) => '<tr><td>' + acct(x.payer) + '</td><td>' + x.count + '</td><td class="num">' + hbar(x.tinybar) + '</td><td>' + esc(x.status) + '</td></tr>').join('') + '</tbody></table>' +
      (a.evidence.length ? '<h2>Evidence</h2><ul>' + a.evidence.map((ev) => '<li>' + esc(ev.type) + ': ' + acct(ev.payer) + (ev.chain ? ' created by ' + ev.chain.map((c) => acct(c.creator)).join(' ← ') : '') + (ev.from ? ' funded by ' + ev.from.map(acct).join(', ') : '') + '</li>').join('') + '</ul>' : '');
  } catch (err) {
    $('log').textContent = 'The verifier stopped: ' + (err?.message ?? err) + '. The mirror node may be rate-limiting; try again in a minute.';
  } finally { $('go').disabled = false; }
});
</script>
</main></html>`;
