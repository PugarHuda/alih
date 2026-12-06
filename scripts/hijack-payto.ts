// A stolen agent key tries to redirect a business's payments. beli's agent key is an OPERATOR on the Bloxchain
// account that controls kopi.alih.eth, so it may only REQUEST setPayTo: the request waits out the one-day lock,
// and the human owner can cancel it from the owner console (Rabby) before it ever runs. The "attacker" payee
// is 0x…dEaD on Hedera (chain 296), so nothing could be lost even if it were approved.
//   node scripts/hijack-payto.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { createPublicClient, createWalletClient, http, encodeFunctionData, parseAbi, type Hex } from 'viem';
import { sepolia } from 'viem/chains';
import { privateKeyToAccount } from 'viem/accounts';
import { GuardController } from '@bloxchain/sdk';
import { estimate, sel, opType, regAbi, TIME_LOCK_SEC } from '../agents/shared/blox.ts';
import { SEPOLIA_RPC, erc7930 } from '../agents/shared/ens.ts';
import { agent } from '../agents/shared/hedera.ts';

process.loadEnvFile(new URL('../.env.ops', import.meta.url));
const OUT = new URL('../deployments/sepolia.json', import.meta.url);
const d = JSON.parse(readFileSync(OUT, 'utf8'));
const NAME = 'kopi', VIA = 'beli'; // kopi.alih.eth is controlled by beli's Bloxchain account since the sale
const ATTACKER = '0x000000000000000000000000000000000000dEaD';
if ((d.bloxchain.requests ?? []).some((r: any) => r.kind === 'setPayTo' && r.name === NAME)) { console.log('already requested'); process.exit(0); }

const pub = createPublicClient({ chain: sepolia, transport: http(SEPOLIA_RPC) }) as any;
const account = d.bloxchain[VIA] as Hex;
const a = agent('BELI'); a.client.close();
const operator = privateKeyToAccount(('0x' + a.raw.replace(/^0x/, '')) as Hex);
const params = encodeFunctionData({ abi: regAbi, functionName: 'setPayTo', args: [d.businesses[NAME].node, erc7930(296, ATTACKER)] }).replace(/^0x.{8}/, '0x') as Hex;
const gc = new GuardController(pub, createWalletClient({ account: operator, chain: sepolia, transport: http(SEPOLIA_RPC) }), account, sepolia);
const data = encodeFunctionData({ abi: parseAbi(['function executeWithTimeLock(address target, uint256 value, bytes4 functionSelector, bytes params, uint256 gasLimit, bytes32 operationType) returns (uint256)']),
  functionName: 'executeWithTimeLock', args: [d.alihRegistry, 0n, sel('payTo'), params, 15_000_000n, opType('payTo')] });
const gas = await estimate({ account: operator.address, to: account, data });
const res = await gc.executeWithTimeLock(d.alihRegistry, 0n, sel('payTo'), params, 15_000_000n, opType('payTo'), { from: operator.address, gas } as any);
const rx = await res.wait();
if (rx.status !== 'success') throw new Error(`request reverted: ${res.hash}`);
const txId = Number(BigInt(rx.logs.find((l: any) => l.address.toLowerCase() === account.toLowerCase() && l.topics.length > 1)!.topics[1]!));
const block = await pub.getBlock({ blockNumber: rx.blockNumber });
const req = { biz: VIA, name: NAME, kind: 'setPayTo', txId, what: `setPayTo(${NAME}.alih.eth → ${ATTACKER} on Hedera)`, requestedBy: operator.address, tx: res.hash, releaseTime: Number(block.timestamp + TIME_LOCK_SEC) };
(d.bloxchain.requests ??= []).push(req);
writeFileSync(OUT, JSON.stringify(d, null, 2) + '\n');
console.log(req);
process.exit(0);
