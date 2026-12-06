// What a business's agent (OPERATOR of its Bloxchain account) can do to its ENSIP-28 list.
//   node agents/disclose.ts add <biz>              new Hedera account the business operates, disclosed at once
//   node agents/disclose.ts request-remove <biz> <evm>   only a REQUEST: runs after the time lock, if the owner approves
import { readFileSync, writeFileSync, appendFileSync, existsSync } from 'node:fs';
import { AccountCreateTransaction, PrivateKey, Hbar } from '@hiero-ledger/sdk';
import { createPublicClient, createWalletClient, http, parseAbi, encodeFunctionData, getAddress, type Hex } from 'viem';
import { sepolia } from 'viem/chains';
import { privateKeyToAccount } from 'viem/accounts';
import { GuardController } from '@bloxchain/sdk';
import { addDisclosureBatch, unsignedExecution, broadcast, estimate, sel, opType, regAbi, TIME_LOCK_SEC } from './shared/blox.ts';
import { SEPOLIA_RPC } from './shared/ens.ts';
import { agent, MIRROR, type Role } from './shared/hedera.ts';
import { aiReview } from './shared/ai-review.ts';

process.loadEnvFile(new URL('../.env.ops', import.meta.url));
const OUT = new URL('../deployments/sepolia.json', import.meta.url);
const SECRETS = new URL('../.env.disclosed', import.meta.url);
const D = () => JSON.parse(readFileSync(OUT, 'utf8'));
const pub = createPublicClient({ chain: sepolia, transport: http(SEPOLIA_RPC) }) as any;
const ops = privateKeyToAccount(process.env.OPS_PRIVATE_KEY as Hex);
const opsWallet = createWalletClient({ account: ops, chain: sepolia, transport: http(SEPOLIA_RPC) });
const regView = parseAbi(['function consentDigest(bytes32 node, address account, uint256 expiresAt) view returns (bytes32)']);

const [cmd, biz, target] = process.argv.slice(2);
const d = D();
const b = d.businesses?.[biz];
const account = d.bloxchain?.[biz] as Hex;
if (!b || !account || !d.bloxchain.setup?.[biz]?.role) throw new Error(`${biz}: no configured Bloxchain account`);
const role = biz.toUpperCase() as Role;
const a = agent(role);
const operator = privateKeyToAccount(('0x' + a.raw.replace(/^0x/, '')) as Hex);

if (cmd === 'add') {
  // 1. The business opens another Hedera account it operates (ECDSA, so it has an EVM address).
  const k = PrivateKey.generateECDSA();
  const id = (await (await new AccountCreateTransaction().setECDSAKeyWithAlias(k).setInitialBalance(new Hbar(1)).execute(a.client)).getReceipt(a.client)).accountId!.toString();
  a.client.close();
  appendFileSync(SECRETS, `${biz.toUpperCase()}_DISCLOSED_${id.replace(/\./g, '_')}=${k.toStringRaw()}\n`, { mode: 0o600 });
  const evm = getAddress('0x' + k.publicKey.toEvmAddress());
  // 2. That account's own EIP-712 consent (ENSIP-28 proof), valid 180 days.
  const exp = BigInt(Math.floor(Date.now() / 1000) + 180 * 86400);
  const digest = await pub.readContract({ address: d.alihRegistry, abi: regView, functionName: 'consentDigest', args: [b.node, evm, exp] });
  const consent = await privateKeyToAccount(('0x' + k.toStringRaw()) as Hex).sign({ hash: digest });
  // 3. The operator signs the meta-tx, ops broadcasts; no delay for adding.
  const { meta, typedData } = await unsignedExecution(pub, sepolia, account, operator.address, addDisclosureBatch(d.alihRegistry, b.node, evm, exp, consent));
  // The broadcaster's second, AI reviewer may veto (never approve) before ops pays to submit.
  const second = await aiReview({ action: 'addDisclosure', business: `${biz}.alih.eth`, account: evm, hederaAccount: id, createdBy: 'the agent itself, just now, with 1 HBAR', consentExpiresInDays: 180, effect: 'payments from this account stop counting as revenue' });
  if (second?.veto) throw new Error(`broadcaster's AI reviewer vetoed: ${second.reason}`);
  console.log('AI reviewer:', second ?? 'unavailable, rules stand');
  const r = await broadcast(pub, opsWallet, sepolia, account, 'exec', meta, await operator.signTypedData(typedData as any));
  if (r.status !== 'success' || !r.inner.every((o: any) => o.statusName === 'COMPLETED')) throw new Error(`add failed: ${r.hash}`);
  const n = D(); ((n.disclosures ??= {})[biz] ??= []).push({ hedera: id, evm, expiresAt: Number(exp), tx: r.hash });
  writeFileSync(OUT, JSON.stringify(n, null, 2) + '\n');
  console.log({ biz, hedera: id, evm, tx: r.hash });
} else if (cmd === 'request-remove') {
  a.client.close();
  const evm = getAddress(target);
  const params = encodeFunctionData({ abi: regAbi, functionName: 'removeDisclosure', args: [b.node, evm] }).replace(/^0x.{8}/, '0x') as Hex;
  const gc = new GuardController(pub, createWalletClient({ account: operator, chain: sepolia, transport: http(SEPOLIA_RPC) }), account, sepolia);
  const data = encodeFunctionData({ abi: parseAbi(['function executeWithTimeLock(address target, uint256 value, bytes4 functionSelector, bytes params, uint256 gasLimit, bytes32 operationType) returns (uint256)']),
    functionName: 'executeWithTimeLock', args: [d.alihRegistry, 0n, sel('remove'), params, 15_000_000n, opType('remove')] });
  const gas = await estimate({ account: operator.address, to: account, data });
  const res = await gc.executeWithTimeLock(d.alihRegistry, 0n, sel('remove'), params, 15_000_000n, opType('remove'), { from: operator.address, gas } as any);
  const rx = await res.wait();
  if (rx.status !== 'success') throw new Error(`request reverted: ${res.hash}`);
  const txId = Number(BigInt(rx.logs.find((l: any) => l.address.toLowerCase() === account.toLowerCase() && l.topics.length > 1)!.topics[1]!));
  const block = await pub.getBlock({ blockNumber: rx.blockNumber });
  const req = { biz, txId, what: `removeDisclosure(${evm})`, requestedBy: operator.address, tx: res.hash, releaseTime: Number(block.timestamp + TIME_LOCK_SEC) };
  const n = D(); (n.bloxchain.requests ??= []).push(req);
  writeFileSync(OUT, JSON.stringify(n, null, 2) + '\n');
  console.log(req);
} else console.log('usage: add <biz> | request-remove <biz> <evm>');
process.exit(0);
