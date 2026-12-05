// One-off: register the four agents in ERC-8004 on Hedera testnet; ids go to deployments.
import { readFileSync, writeFileSync } from 'node:fs';
import { register, setUri, registration, dataUri } from '../agents/shared/erc8004.ts';

const ORIGIN = process.env.PUBLIC_ORIGIN ?? 'https://alih.vercel.app';
const DESC: Record<string, string> = {
  kopi: 'Sells an HBAR risk brief over x402 on Hedera. Revenue audited by alih.',
  ramai: 'Sells the same brief. Its revenue claims are audited by alih.',
  audit: 'Audits agent revenue on the Hedera mirror node and challenges bonds on AlihCourt.',
  beli: 'Buys agent businesses priced on audited revenue, under an on-path policy and a human co-signer.',
};
const path = new URL('../deployments/hedera-testnet.json', import.meta.url);
const d = JSON.parse(readFileSync(path, 'utf8'));
d.erc8004 ??= {};
for (const biz of Object.keys(DESC)) {
  if (d.erc8004[biz]) continue;
  const { agentId, tx } = await register(biz.toUpperCase(), dataUri(registration(biz, DESC[biz], ORIGIN)));
  await setUri(biz.toUpperCase(), agentId, dataUri(registration(biz, DESC[biz], ORIGIN, agentId)));
  d.erc8004[biz] = { agentId, tx };
  writeFileSync(path, JSON.stringify(d, null, 2) + '\n');
  console.log(biz, agentId, tx);
}
process.exit(0);
