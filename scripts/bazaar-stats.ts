// The wider market, with no names: run alih-2 over every seller listed in the Blocky402 testnet bazaar
// (ours excluded) and keep ONLY the totals. Per-seller results are never written or printed: alih does
// not label another team without its consent.
//   node scripts/bazaar-stats.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { audit, mirror } from '../verifier/pnl.ts';
import { SINCE } from '../agents/beli.ts';

const OUT = new URL('../deployments/bazaar-stats.json', import.meta.url);
const ours = new Set(Object.keys(JSON.parse(readFileSync(new URL('../deployments/hedera-testnet.json', import.meta.url), 'utf8')).builderAccounts.accounts));
const items: any[] = [];
for (let offset = 0; ; offset += 100) {
  const page = await (await fetch(`https://api.testnet.blocky402.com/discovery/resources?limit=100&offset=${offset}`)).json();
  items.push(...(page.items ?? []));
  if (!page.pagination || offset + 100 >= page.pagination.total) break;
}
const sellers = [...new Set(items.flatMap((r) => (r.accepts ?? []).filter((a: any) => a.network === 'hedera:testnet').map((a: any) => a.payTo)))].filter((id) => /^0\.0\.\d+$/.test(id) && !ours.has(id));

const to = String(Math.floor(Date.now() / 1000));
const t = { sellers: sellers.length, failed: 0, withSales: 0, sales: 0, gross: 0, proven: 0, unresolved: 0, audited: 0, sellersWithProof: 0, singleCustomer: 0 };
for (const business of sellers) {
  try {
    const a = await audit(mirror(), { business, disclosed: [], from: SINCE, to, method: 'alih-2' });
    if (!a.payments) continue;
    const proven = a.byPayer.filter((p) => p.status === 'proven-related').reduce((s, p) => s + p.tinybar, 0);
    t.withSales++; t.sales += a.payments; t.gross += a.gross; t.audited += a.audited; t.proven += proven;
    t.unresolved += a.byPayer.filter((p) => p.status === 'unresolved').reduce((s, p) => s + p.tinybar, 0);
    if (proven) t.sellersWithProof++;
    if (a.concentration!.payers <= 1) t.singleCustomer++;
  } catch { t.failed++; }
}
const stats = { method: 'alih-2', scope: 'x402 sales settled in HBAR on hedera:testnet, to sellers listed in the Blocky402 bazaar, builder accounts excluded', from: SINCE, to,
  ...t, grossHbar: t.gross / 1e8, provenHbar: t.proven / 1e8, auditedHbar: t.audited / 1e8, unresolvedHbar: t.unresolved / 1e8, provenShare: t.gross ? t.proven / t.gross : 0 };
writeFileSync(OUT, JSON.stringify(stats, null, 2) + '\n');
console.log(stats);
process.exit(0);
