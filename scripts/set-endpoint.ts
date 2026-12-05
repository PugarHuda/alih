// An agent updates its own ENSIP-26 endpoint, signed by its own key: the EAC setter role AlihRegistry
// granted it on agent-endpoint[web] (and nothing else on that resolver).
//   node scripts/set-endpoint.ts <ROLE> <url>
import { createWalletClient, createPublicClient, http, parseAbi, encodeFunctionData, toHex, type Hex } from 'viem';
import { sepolia } from 'viem/chains';
import { privateKeyToAccount } from 'viem/accounts';
import { packetToBytes } from 'viem/ens';
import { SEPOLIA_RPC, textOf } from '../agents/shared/ens.ts';
import { estimate } from '../agents/shared/blox.ts';
import { agent, type Role } from '../agents/shared/hedera.ts';
import D from '../deployments/sepolia.json' with { type: 'json' };

const [role, url] = process.argv.slice(2) as [Role, string];
const label = role.toLowerCase();
const biz = (D as any).businesses[label];
if (!biz || !/^https:\/\//.test(url ?? '')) throw new Error('usage: <ROLE> <https url>');
const a = agent(role); a.client.close();
const key = privateKeyToAccount(('0x' + a.raw.replace(/^0x/, '')) as Hex);
const data = encodeFunctionData({ abi: parseAbi(['function setText(bytes name, string key, string value)']), functionName: 'setText', args: [toHex(packetToBytes(`${label}.alih.eth`)), 'agent-endpoint[web]', url] });
const pub = createPublicClient({ chain: sepolia, transport: http(SEPOLIA_RPC) });
const hash = await createWalletClient({ account: key, chain: sepolia, transport: http(SEPOLIA_RPC) })
  .sendTransaction({ to: biz.resolver, data, gas: await estimate({ account: key.address, to: biz.resolver, data }) });
const rx = await pub.waitForTransactionReceipt({ hash });
console.log(label, rx.status, hash, '->', await textOf(`${label}.alih.eth`, 'agent-endpoint[web]'));
process.exit(0);
