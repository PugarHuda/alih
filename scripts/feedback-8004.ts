// audit.alih.eth posts its verdicts to ERC-8004 reputation on Hedera: value = audited share of claimed
// revenue (bps). kopi is audited on the account it earned on BEFORE its sale (the name now pays the buyer).
//   node scripts/feedback-8004.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { audit as runAudit, mirror, hashOf } from '../verifier/pnl.ts';
import { giveAuditFeedback, dataUri } from '../agents/shared/erc8004.ts';
import H from '../deployments/hedera-testnet.json' with { type: 'json' };
import V from '../deployments/verdicts.json' with { type: 'json' };

const OUT = new URL('../deployments/hedera-testnet.json', import.meta.url);
const ORIGIN = 'https://alih-sooty.vercel.app';
const S = JSON.parse(readFileSync(new URL('../deployments/sepolia.json', import.meta.url), 'utf8'));
const sale = S.bridge.find((b: any) => b.kind === 'transfer' && b.biz === 'kopi');
const kopiAccount = process.env.KOPI_ACCOUNT_ID!;
const to = String(Math.floor(Number(sale.hedera.at)));
const kopi = await runAudit(mirror(), { business: kopiAccount, disclosed: [], from: '1796317200', to });
const ramai = (V as any)['0'];
const rows = [
  { biz: 'kopi', agentId: (H as any).erc8004.kopi.agentId, a: kopi, hash: hashOf(kopi), note: `audited before sale (listing ${sale.hedera.listing})` },
  { biz: 'ramai', agentId: (H as any).erc8004.ramai.agentId, a: ramai.audit, hash: ramai.verdictHash, note: 'challenge 0 proven: H1, H2 created by ramai' },
];
const done: any[] = [];
for (const r of rows) {
  const bps = r.a.claimed ? Math.round((r.a.audited / r.a.claimed) * 10_000) : 0;
  const uri = dataUri({ biz: `${r.biz}.alih.eth`, account: r.a.business, window: r.a.window, payments: r.a.payments, claimedTinybar: r.a.claimed, auditedTinybar: r.a.audited, evidence: r.a.evidence?.length ?? 0, verdictHash: r.hash, note: r.note });
  const tx = await giveAuditFeedback('AUDIT', r.agentId, bps, r.hash, `${ORIGIN}/${r.biz}/v1/brief`, uri);
  done.push({ biz: r.biz, agentId: r.agentId, auditedBps: bps, verdictHash: r.hash, tx: tx.hash });
  console.log(r.biz, r.agentId, `${bps} bps`, tx.hash);
}
const d = JSON.parse(readFileSync(OUT, 'utf8'));
d.erc8004Feedback = done;
writeFileSync(OUT, JSON.stringify(d, null, 2) + '\n');
process.exit(0);
