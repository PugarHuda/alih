// alih.eth on ENSv2 Sepolia, from the ops key: UserRegistry (subregistry), AlihRegistry (holds every
// <biz>.alih.eth, admins each business's resolver), the .eth registration (commit-reveal, MockUSDC),
// four businesses with ENSIP-25/26/31 records, then alih.eth to the human owner (Rabby).
// Each step records itself in deployments/sepolia.json, so a rerun resumes where it stopped.
//   node scripts/deploy-ens.ts
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { createWalletClient, createPublicClient, http, parseAbi, encodeFunctionData, encodeDeployData, keccak256, toHex, zeroAddress, zeroHash, type Hex } from 'viem';
import { sepolia } from 'viem/chains';
import { privateKeyToAccount } from 'viem/accounts';
import { agent, type Role } from '../agents/shared/hedera.ts';
import { ENS, erc7930, SEPOLIA_RPC } from '../agents/shared/ens.ts';

process.loadEnvFile(new URL('../.env.ops', import.meta.url));
const OUT = new URL('../deployments/sepolia.json', import.meta.url);
const H = JSON.parse(readFileSync(new URL('../deployments/hedera-testnet.json', import.meta.url), 'utf8'));
const d: any = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : { chainId: 11155111, ens: ENS };
const save = () => writeFileSync(OUT, JSON.stringify(d, null, 2) + '\n');

const ops = privateKeyToAccount(process.env.OPS_PRIVATE_KEY as Hex);
const pub = createPublicClient({ chain: sepolia, transport: http(SEPOLIA_RPC) });
const wallet = createWalletClient({ account: ops, chain: sepolia, transport: http(SEPOLIA_RPC) });
const HUMAN = H.humanOwner.evm as Hex;
const ORIGIN = process.env.ALIH_ORIGIN ?? 'http://localhost:4021';
const ALL_ROLES = BigInt('0x' + '1'.repeat(64));
const YEAR = 365n * 86400n;

const abi = parseAbi([
  'function deployProxy(address implementation, uint256 salt, bytes data) returns (address)',
  'function initialize((address account, uint256 roleBitmap)[] grants)',
  'function grantRootRoles(uint256 roleBitmap, address account) returns (bool)',
  'function revokeRootRoles(uint256 roleBitmap, address account) returns (bool)',
  'function hasRootRoles(uint256 roleBitmap, address account) view returns (bool)',
  'function commit(bytes32 commitment)',
  'function makeCommitment(string label, address owner, bytes32 secret, address subregistry, address resolver, uint64 duration, bytes32 referrer) pure returns (bytes32)',
  'function register(string label, address owner, bytes32 secret, address subregistry, address resolver, uint64 duration, address paymentToken, bytes32 referrer) returns (uint256)',
  'function getRegisterPrice(string label, uint64 duration, address paymentToken) view returns (uint256 base, uint256 premium)',
  'function isAvailable(string label) view returns (bool)',
  'function mint(address to, uint256 amount)',
  'function approve(address spender, uint256 amount) returns (bool)',
  'function safeTransferFrom(address from, address to, uint256 id, uint256 amount, bytes data)',
  'function predictClone(address deployer, address initialOwner, uint256 index, bytes32 salt) view returns (address)',
  'function spawn(string label, address controller, address agent, string[] keys, string[] values, bytes payTo) returns (bytes32)',
  'function businessOf(bytes32 node) view returns (address controller, address agent, address resolver, address[] accounts, bool pruned)',
  'function namehash(string label) pure returns (bytes32)',
]);

let nonce = await pub.getTransactionCount({ address: ops.address, blockTag: 'pending' });
// Sepolia prices state creation well above what forge's local EVM charges, so limits come from the node.
const gasFor = async (req: any) => (await pub.estimateGas({ account: ops, ...req }) * 13n) / 10n;
async function tx(to: Hex, fn: string, args: any[]) {
  const data = encodeFunctionData({ abi, functionName: fn as any, args: args as any });
  const hash = await wallet.sendTransaction({ to, data, gas: await gasFor({ to, data }), nonce: nonce++ });
  const rx = await pub.waitForTransactionReceipt({ hash });
  if (rx.status !== 'success') throw new Error(`${fn} reverted: ${hash}`);
  console.log(fn, hash);
  return rx;
}
const sim = (to: Hex, fn: string, args: any[]) => pub.simulateContract({ account: ops, address: to, abi, functionName: fn as any, args: args as any }).then((r) => r.result as any);

// 1. The subregistry of alih.eth. Ops holds root roles until the end of this script.
if (!d.userRegistry) {
  const args = [ENS.userRegistryImpl, BigInt(keccak256(toHex('alih.eth names'))), encodeFunctionData({ abi, functionName: 'initialize', args: [[{ account: ops.address, roleBitmap: ALL_ROLES }]] })];
  d.userRegistry = await sim(ENS.factory, 'deployProxy', args);
  await tx(ENS.factory, 'deployProxy', args);
  save();
}

// 2. AlihRegistry; reviewers = the same 2-of-3 quorum as AlihCourt on Hedera.
if (!d.alihRegistry) {
  const art = JSON.parse(readFileSync(new URL('../contracts/out/AlihRegistry.sol/AlihRegistry.json', import.meta.url), 'utf8'));
  const reviewers = [H.reviewers.audit, H.reviewers.auditor2, H.reviewers.human];
  const data = encodeDeployData({ abi: art.abi, bytecode: art.bytecode.object, args: [d.userRegistry, ENS.factory, ENS.resolverImpl, reviewers] });
  const hash = await wallet.sendTransaction({ data, gas: await gasFor({ data }), nonce: nonce++ });
  const rx = await pub.waitForTransactionReceipt({ hash });
  if (rx.status !== 'success') throw new Error(`AlihRegistry deploy reverted: ${hash} (gas used ${rx.gasUsed})`);
  d.alihRegistry = rx.contractAddress;
  d.reviewers = reviewers;
  console.log('AlihRegistry', d.alihRegistry, hash);
  save();
  await tx(d.userRegistry, 'grantRootRoles', [1n, d.alihRegistry]); // ROLE_REGISTRAR
}

// 3. alih.eth: commit, wait MIN_COMMITMENT_AGE (60 s), pay MockUSDC, register to ops with the subregistry.
if (!d.alihEth) {
  if (!(await pub.readContract({ address: ENS.registrar, abi, functionName: 'isAvailable', args: ['alih'] }))) throw new Error('alih.eth taken');
  const secret = toHex(randomBytes(32));
  const c = [ 'alih', ops.address, secret, d.userRegistry, zeroAddress, YEAR, zeroHash ] as const;
  const commitment = await pub.readContract({ address: ENS.registrar, abi, functionName: 'makeCommitment', args: c as any });
  await tx(ENS.registrar, 'commit', [commitment]);
  const [base, premium] = await pub.readContract({ address: ENS.registrar, abi, functionName: 'getRegisterPrice', args: ['alih', YEAR, ENS.mockUsdc] }) as [bigint, bigint];
  await tx(ENS.mockUsdc, 'mint', [ops.address, base + premium]);
  await tx(ENS.mockUsdc, 'approve', [ENS.registrar, base + premium]);
  await new Promise((r) => setTimeout(r, 75_000));
  const rx = await tx(ENS.registrar, 'register', ['alih', ops.address, secret, d.userRegistry, zeroAddress, YEAR, ENS.mockUsdc, zeroHash]);
  const reg = rx.logs.find((l) => l.address.toLowerCase() === ENS.ethRegistry.toLowerCase() && l.topics[0] === keccak256(toHex('TransferSingle(address,address,address,uint256,uint256)')));
  d.alihEth = { tokenId: reg ? BigInt('0x' + reg.data.slice(2, 66)).toString() : null, tx: rx.transactionHash, paid: `${Number(base + premium) / 1e6} MockUSDC` };
  save();
}

// 4. Businesses. Controllers of kopi/ramai are the human's Bloxchain accounts, predicted (CREATE2)
// so the names can be spawned before the human mints them; audit and beli are controlled by the human.
const blox = async (i: number) => pub.readContract({ address: ENS.bloxFactory, abi, functionName: 'predictClone', args: [HUMAN, HUMAN, BigInt(i), zeroHash] }) as Promise<Hex>;
d.bloxchain ??= { kopi: await blox(0), ramai: await blox(1), beli: await blox(2), owner: HUMAN, note: 'predictClone(owner, owner, index, 0): minted by the owner' };
const roles: Record<string, { role: Role; kind: string; context: string; controller: Hex }> = {
  kopi: { role: 'KOPI', kind: 'business', context: 'HBAR/USDC market brief over x402 on Hedera testnet, 0.1 HBAR a call', controller: d.bloxchain.kopi },
  ramai: { role: 'RAMAI', kind: 'business', context: 'HBAR/USDC market brief over x402 on Hedera testnet, 0.1 HBAR a call', controller: d.bloxchain.ramai },
  audit: { role: 'AUDIT', kind: 'auditor', context: 'Audits x402 revenue on Hedera: counts payments from accounts a business created or funded, and challenges overclaims', controller: HUMAN },
  beli: { role: 'BELI', kind: 'buyer', context: 'Buys agent businesses on audited revenue only, within code-enforced limits', controller: HUMAN },
};
d.businesses ??= {};
for (const [label, b] of Object.entries(roles)) {
  if (d.businesses[label]) continue;
  const a = agent(b.role); a.client.close();
  const evm = a.evm!; // the agent's secp256k1 key: same address on Sepolia
  const keys = ['alih.role', 'agent-context', 'agent-endpoint[web]', `agent-registration[${erc7930(296, H.erc8004Registries?.identity ?? '0x8004A818BFB912233c491871b3d84c89A494BD9e')}][${H.erc8004[label].agentId}]`];
  const values = [b.kind, b.context, b.kind === 'business' ? `${ORIGIN}/${label}/v1/brief` : ORIGIN, '1'];
  const payTo = erc7930(296, a.evm!);
  const node = await sim(d.alihRegistry, 'spawn', [label, b.controller, evm, keys, values, payTo]);
  const rx = await tx(d.alihRegistry, 'spawn', [label, b.controller, evm, keys, values, payTo]);
  const [, , resolver] = await pub.readContract({ address: d.alihRegistry, abi, functionName: 'businessOf', args: [node] }) as any;
  d.businesses[label] = { name: `${label}.alih.eth`, node, resolver, controller: b.controller, agent: evm, hederaAccount: a.id.toString(), tx: rx.transactionHash };
  save();
}

// 5. The human owns alih.eth: the .eth token (its roles move with it) and root roles on the subregistry.
if (!d.handedOver) {
  if (d.alihEth.tokenId) await tx(ENS.ethRegistry, 'safeTransferFrom', [ops.address, HUMAN, BigInt(d.alihEth.tokenId), 1n, '0x']);
  await tx(d.userRegistry, 'grantRootRoles', [ALL_ROLES, HUMAN]);
  d.handedOver = { to: HUMAN, note: 'alih.eth token + UserRegistry root roles. Ops keeps AlihRegistry.admin (spawn only).' };
  save();
}
// Ops gives up its own root roles on the subregistry; AlihRegistry keeps ROLE_REGISTRAR.
if (!d.opsRevoked) {
  await tx(d.userRegistry, 'revokeRootRoles', [ALL_ROLES, ops.address]);
  if (await pub.readContract({ address: d.userRegistry, abi, functionName: 'hasRootRoles', args: [1n, ops.address] })) throw new Error('ops still holds root roles');
  d.opsRevoked = true;
  save();
}
console.log(JSON.stringify(d, null, 2));
process.exit(0);
