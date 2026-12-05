// Evidence of what an agent key can NOT do, as real reverted transactions on Sepolia. Each attempt is
// simulated first so the recorded reason is the decoded revert, then sent so the revert is on chain.
//   node scripts/rejected.ts <biz> <txId> <disclosedEvm>
import { readFileSync, writeFileSync } from 'node:fs';
import { createPublicClient, createWalletClient, http, parseAbi, encodeFunctionData, toHex, type Hex } from 'viem';
import { sepolia } from 'viem/chains';
import { privateKeyToAccount } from 'viem/accounts';
import { packetToBytes } from 'viem/ens';
import { ABIS, ALL_ERROR_ABI } from '@bloxchain/sdk';
import { SEPOLIA_RPC } from '../agents/shared/ens.ts';
import { agent, type Role } from '../agents/shared/hedera.ts';

const OUT = new URL('../deployments/sepolia.json', import.meta.url);
const d = JSON.parse(readFileSync(OUT, 'utf8'));
const [biz, txId, evm] = process.argv.slice(2);
const a = agent(biz.toUpperCase() as Role); a.client.close();
const key = privateKeyToAccount(('0x' + a.raw.replace(/^0x/, '')) as Hex);
const pub = createPublicClient({ chain: sepolia, transport: http(SEPOLIA_RPC) }) as any;
const w = createWalletClient({ account: key, chain: sepolia, transport: http(SEPOLIA_RPC) });
const regAbi = parseAbi(['function removeDisclosure(bytes32 node, address account)', 'error NotController()']);
const resAbi = parseAbi(['function setData(bytes name, string key, bytes value)', 'error EACUnauthorizedAccountRoles(uint256 resource, uint256 roleBitmap, address account)']);
const b = d.businesses[biz];

const attempts = [
  { what: 'agent approves its own time-locked removal', to: d.bloxchain[biz], abi: [...(ABIS as any).GuardController, ...ALL_ERROR_ABI], fn: 'approveTimeLockExecution', args: [BigInt(txId)] },
  { what: 'agent calls AlihRegistry.removeDisclosure directly', to: d.alihRegistry, abi: regAbi, fn: 'removeDisclosure', args: [b.node, evm] },
  { what: 'agent writes accounts[296] on its resolver directly (EAC)', to: b.resolver, abi: resAbi, fn: 'setData', args: [toHex(packetToBytes(`${biz}.alih.eth`)), 'accounts[296]', '0x'] },
];
const out = [];
for (const t of attempts) {
  let reason = 'did not revert';
  try { await pub.simulateContract({ account: key.address, address: t.to, abi: t.abi, functionName: t.fn, args: t.args }); }
  catch (e: any) { reason = e.cause?.data?.errorName ?? e.cause?.signature ?? e.shortMessage; }
  if (reason === 'did not revert') throw new Error(`${t.what}: allowed!`);
  const hash = await w.sendTransaction({ to: t.to, data: encodeFunctionData({ abi: t.abi, functionName: t.fn, args: t.args }), gas: 2_000_000n });
  const rx = await pub.waitForTransactionReceipt({ hash });
  out.push({ biz, by: key.address, what: t.what, reason, tx: hash, status: rx.status });
  console.log(t.what, '->', reason, rx.status, hash);
}
(d.evidence ??= {}).rejected = [...(d.evidence.rejected ?? []), ...out];
writeFileSync(OUT, JSON.stringify(d, null, 2) + '\n');
process.exit(0);
