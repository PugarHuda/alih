// Rehearsal of the whole Bloxchain flow on an anvil fork of Sepolia, with local keys standing in for
// the human (owner), ops (broadcaster) and the agent (OPERATOR). Run before asking the real owner
// to sign anything:   anvil --fork-url <sepolia> --port 8546 --auto-impersonate
//                     node scripts/blox-fork-check.ts
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createPublicClient, createWalletClient, http, parseAbi, zeroHash, type Hex } from 'viem';
import { sepolia } from 'viem/chains';
import { privateKeyToAccount } from 'viem/accounts';
import { GuardController, ABIS, ALL_ERROR_ABI } from '@bloxchain/sdk';
import { mintTx, guardBatch, roleBatch, unsignedMeta, unsignedExecution, addDisclosureBatch, broadcast, sel, opType, regAbi } from '../agents/shared/blox.ts';
import { ENS } from '../agents/shared/ens.ts';

const RPC = process.env.FORK_RPC ?? 'http://127.0.0.1:8546';
const chain = { ...sepolia, rpcUrls: { default: { http: [RPC] } } };
const pub = createPublicClient({ chain, transport: http(RPC) }) as any;
const keys = [ // anvil's well-known dev keys
  '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80', '0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d',
  '0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a', '0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6',
] as const;
const [owner, bcast, operator, hidden] = keys.map((k) => privateKeyToAccount(k));
const w = (a: any) => createWalletClient({ account: a, chain, transport: http(RPC) });
const D = JSON.parse(readFileSync(new URL('../deployments/sepolia.json', import.meta.url), 'utf8'));
const REG = D.alihRegistry as Hex;
const regView = parseAbi([
  'function spawn(string label, address controller, address agent, string[] keys, string[] values, bytes payTo) returns (bytes32)',
  'function businessOf(bytes32 node) view returns (address controller, address agent, address resolver, address[] accounts, bool pruned)',
  'function consentDigest(bytes32 node, address account, uint256 expiresAt) view returns (bytes32)',
  'function admin() view returns (address)',
  'function predictClone(address deployer, address initialOwner, uint256 index, bytes32 salt) view returns (address)',
]);
const expectRevert = async (p: Promise<any>, name: string) => {
  try { await p; } catch (e: any) { const m = String(e?.cause?.data?.errorName ?? e?.data?.errorName ?? '') + ' ' + String(e?.shortMessage ?? ''); assert.match(m, new RegExp(name), m.slice(0, 400)); console.log('  rejected as expected:', name); return; }
  assert.fail(`expected ${name}`);
};
const send = async (wc: any, req: any) => {
  const h = await wc.sendTransaction(req);
  const rx = await pub.waitForTransactionReceipt({ hash: h });
  assert.equal(rx.status, 'success', `tx ${h} reverted`);
  return rx;
};

const IDX = Date.now() % 1e6; // fresh clone slot per run (the fork keeps earlier runs)
// 1. A test business controlled by the owner's (predicted) account, spawned by the impersonated admin.
const account = await pub.readContract({ address: ENS.bloxFactory, abi: regView, functionName: 'predictClone', args: [owner.address, owner.address, BigInt(IDX), zeroHash] }) as Hex;
const admin = await pub.readContract({ address: REG, abi: regView, functionName: 'admin' });
const adminWallet = createWalletClient({ account: admin, chain, transport: http(RPC) });
await pub.request({ method: 'anvil_setBalance', params: [admin, '0x56BC75E2D63100000'] });
const label = `fork${Date.now() % 1e6}`;
const { result: node } = await pub.simulateContract({ account: admin, address: REG, abi: regView, functionName: 'spawn', args: [label, account, operator.address, [], [], '0x0001000002012814' + operator.address.slice(2)] });
await send(adminWallet, { to: REG, data: (await import('viem')).encodeFunctionData({ abi: regView, functionName: 'spawn', args: [label, account, operator.address, [], [], ('0x0001000002012814' + operator.address.slice(2)) as Hex] }) });
console.log('1. spawned', label, 'controller', account);

// 2. Owner mints (owner == msg.sender).
await send(w(owner), { ...mintTx(owner.address, bcast.address, IDX), gas: 30_000_000n }); // fork runs pre-Glamsterdam pricing
assert.ok((await pub.getCode({ address: account }))?.length > 2, 'account minted at the predicted address');
console.log('2. minted', account);

// 3. Guard + role batches: owner signs EIP-712, broadcaster submits; inner status must be success.
for (const [kind, b] of [['guard', guardBatch(pub, REG)], ['role', await roleBatch(pub, operator.address)]] as const) {
  const { meta, typedData } = await unsignedMeta(pub, chain, account, owner.address, b as any);
  const sig = await owner.signTypedData(typedData as any);
  const r = await broadcast(pub, w(bcast), chain, account, kind, meta, sig, pub);
  console.log(`3. ${kind} batch`, r.hash, JSON.stringify(r.inner, (_, v) => (typeof v === 'bigint' ? v.toString() : v)));
  assert.ok(r.inner.every((o: any) => o.status === 'COMPLETED' || o.statusName === 'COMPLETED' || o.ok === true), `${kind} inner failed`);
}

// 4. Operator adds a disclosure at once (hidden account's consent, operator's meta-tx signature).
const exp = BigInt(Math.floor(Date.now() / 1000) + 30 * 86400);
const digest = await pub.readContract({ address: REG, abi: regView, functionName: 'consentDigest', args: [node, hidden.address, exp] });
const consent = await hidden.sign({ hash: digest });
const add = addDisclosureBatch(REG, node, hidden.address, exp, consent);
const um = await unsignedExecution(pub, chain, account, operator.address, add);
const r4 = await broadcast(pub, w(bcast), chain, account, 'exec', um.meta, await operator.signTypedData(um.typedData as any), pub);
let [, , , accounts] = await pub.readContract({ address: REG, abi: regView, functionName: 'businessOf', args: [node] }) as any;
console.log('4. operator added disclosure', r4.hash, accounts);
assert.deepEqual(accounts.map((a: string) => a.toLowerCase()), [hidden.address.toLowerCase()]);

// 5. Operator can only REQUEST the removal; nobody can run it before the time lock.
const gc = (a: any) => new GuardController(pub, w(a), account, chain);
const params = (await import('viem')).encodeFunctionData({ abi: regAbi, functionName: 'removeDisclosure', args: [node, hidden.address] }).replace(/^0x.{8}/, '0x') as Hex;
const req = await gc(operator).executeWithTimeLock(REG, 0n, sel('remove'), params, 1_000_000n, opType('remove'), { from: operator.address, gas: 3_000_000n } as any);
const rx5 = await req.wait();
const txId = BigInt(rx5.logs.find((l: any) => l.address.toLowerCase() === account.toLowerCase() && l.topics.length > 1)!.topics[1]!);
console.log('5. operator requested removal, txId', txId);
// Decoded from the revert data by simulation, so the error NAME is what is checked.
const approveAs = (a: any) => pub.simulateContract({ account: a.address, address: account, abi: [...(ABIS as any).GuardController, ...ALL_ERROR_ABI], functionName: 'approveTimeLockExecution', args: [txId] });
await expectRevert(approveAs(owner), 'BeforeReleaseTime');
await expectRevert(approveAs(operator), 'NoPermission');

// 6. After a day the owner approves and the disclosure is gone.
await pub.request({ method: 'evm_increaseTime', params: [86_401] });
await pub.request({ method: 'evm_mine', params: [] });
const ok = await (await gc(owner).approveTimeLockExecution(txId, { from: owner.address, gas: 3_000_000n } as any)).wait();
assert.equal(ok.status, 'success');
[, , , accounts] = await pub.readContract({ address: REG, abi: regView, functionName: 'businessOf', args: [node] }) as any;
console.log('6. owner approved after the lock', ok.transactionHash, accounts);
assert.deepEqual(accounts, []);
console.log('fork rehearsal: all steps pass');
process.exit(0);
