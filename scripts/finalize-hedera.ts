// After the sale and the prune: beli takes back its bid on kopi's leftover listing, and every agent's
// ERC-8004 registration points at the public deployment (ramai marked inactive: pruned).
import { readFileSync, writeFileSync } from 'node:fs';
import { MARKET, marketAbi, send, read } from '../agents/shared/alih.ts';
import { registration, dataUri, setUri } from '../agents/shared/erc8004.ts';
import { textOf } from '../agents/shared/ens.ts';

const OUT = new URL('../deployments/hedera-testnet.json', import.meta.url);
const d = JSON.parse(readFileSync(OUT, 'utf8'));
const ORIGIN = 'https://alih-sooty.vercel.app';

const [, , , live] = await read(MARKET, marketAbi, 'bids', [2n]);
if (live) console.log('withdraw bid 2', (await send('BELI', MARKET, marketAbi, 'withdrawBid', [2n])).hash);

d.erc8004Uris = {};
for (const biz of ['kopi', 'ramai', 'audit', 'beli']) {
  const reg = registration(biz, await textOf(`${biz}.alih.eth`, 'agent-context'), ORIGIN, d.erc8004[biz].agentId);
  if (biz === 'ramai') reg.active = false;
  const r = await setUri(biz.toUpperCase(), d.erc8004[biz].agentId, dataUri(reg));
  d.erc8004Uris[biz] = r.hash;
  console.log(biz, r.hash);
}
writeFileSync(OUT, JSON.stringify(d, null, 2) + '\n');
process.exit(0);
