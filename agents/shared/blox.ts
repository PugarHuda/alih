// Bloxchain BasicAccount per business (Sepolia), the controller of <biz>.alih.eth in AlihRegistry.
//   owner       = the human (Rabby): approves or cancels time-locked requests, signs config batches
//   broadcaster = ops: submits signed meta-transactions, pays gas
//   OPERATOR    = the agent key: may ADD a disclosure at once (signed meta-tx), may only REQUEST
//                 removeDisclosure / setPayTo, which run after the time lock and the owner's approval
// The owner is deliberately NOT given SIGN_META_APPROVE: that path skips the release time.
import {
  GuardController, RuntimeRBAC, MetaTransactionSigner, metaTxDeadlineFor, buildMetaTxTypedData, EngineBlox, TxAction,
  encodeRegisterFunction, encodeAddTargetToWhitelist, guardConfigBatchExecutionParams, roleConfigBatchExecutionParams,
  encodeCreateRole, encodeAddWallet, encodeAddFunctionToRole, GuardConfigActionType, RoleConfigActionType,
  GUARD_CONTROLLER_FUNCTION_SELECTORS as GC, GUARD_CONTROLLER_OPERATION_TYPES as GC_OP,
  RUNTIME_RBAC_FUNCTION_SELECTORS as RB, RUNTIME_RBAC_OPERATION_TYPES as RB_OP, readInnerOutcomes, ABIS,
  SECURITY_FUNCTION_SELECTORS, OPERATION_TYPES,
  type MetaTransaction,
} from '@bloxchain/sdk';
import { createPublicClient, http, encodeFunctionData, parseAbi, keccak256, toHex, toFunctionSelector, zeroHash, decodeAbiParameters, parseAbiParameters, encodeAbiParameters, type Hex, type PublicClient, type WalletClient, type Chain } from 'viem';
import SEPOLIA_DEPLOY from '../../deployments/sepolia.json' with { type: 'json' };
import { sepolia } from 'viem/chains';
import { ENS } from './ens.ts';

export const DEFS = { guard: '0xc3978841885f8c6f7b408b7264c63842d66d0b2c', rbac: '0xebf95ea80e5a5576f49b1458babbe5694e01c895' } as const;
export const TIME_LOCK_SEC = 86_400n; // BasicAccount minimum
export const OPERATOR_ROLE = keccak256(toHex('OPERATOR'));
const A = TxAction;

export const FN = {
  add: { sig: 'addDisclosure(bytes32,address,uint256,bytes)', op: 'ALIH_ADD_DISCLOSURE', actions: [A.SIGN_META_REQUEST_AND_APPROVE, A.EXECUTE_META_REQUEST_AND_APPROVE] },
  remove: { sig: 'removeDisclosure(bytes32,address)', op: 'ALIH_REMOVE_DISCLOSURE', actions: [A.EXECUTE_TIME_DELAY_REQUEST, A.EXECUTE_TIME_DELAY_APPROVE, A.EXECUTE_TIME_DELAY_CANCEL] },
  payTo: { sig: 'setPayTo(bytes32,bytes)', op: 'ALIH_SET_PAY_TO', actions: [A.EXECUTE_TIME_DELAY_REQUEST, A.EXECUTE_TIME_DELAY_APPROVE, A.EXECUTE_TIME_DELAY_CANCEL] },
} as const;
export const sel = (f: keyof typeof FN) => toFunctionSelector(FN[f].sig) as Hex;
export const opType = (f: keyof typeof FN) => keccak256(toHex(FN[f].op));

export const regAbi = parseAbi([
  'function addDisclosure(bytes32 node, address account, uint256 expiresAt, bytes sig)',
  'function removeDisclosure(bytes32 node, address account)',
  'function setPayTo(bytes32 node, bytes preference)',
]);
const factoryAbi = parseAbi(['function cloneBloxDeterministic(address initialOwner, address broadcaster, address recovery, uint256 timeLockPeriodSec, uint256 index, bytes32 salt) returns (address)']);

/** The owner's mint (initialOwner must be msg.sender). Address = predictClone(owner, owner, index, 0). */
export const mintTx = (owner: Hex, broadcaster: Hex, index: number) => ({
  to: ENS.bloxFactory as Hex,
  data: encodeFunctionData({ abi: factoryAbi, functionName: 'cloneBloxDeterministic', args: [owner, broadcaster, owner, TIME_LOCK_SEC, BigInt(index), zeroHash] }),
  // The factory docs say 16,777,216; on Sepolia since Glamsterdam (state-creation repricing) a mint
  // uses ~76.5M. Measured: probe mint 0x4e9e7f... (deployments/sepolia.json bloxchain.probe).
  gas: 95_000_000n,
});

// publicnode caps eth_estimateGas below what these calls now need; Tenderly's gateway does not.
export const ESTIMATE_RPC = process.env.SEPOLIA_ESTIMATE_RPC ?? 'https://sepolia.gateway.tenderly.co';
const estimator = createPublicClient({ chain: sepolia, transport: http(ESTIMATE_RPC) });
// An explicit ceiling: without one the estimator's own search cap is too low for the role batch.
export const estimate = async (req: { account: Hex; to: Hex; data: Hex }) => (await estimator.estimateGas({ ...req, gas: 150_000_000n }) * 13n) / 10n;

type Batch = { handler: Hex; op: Hex; exec: Hex; params: Hex; gas: bigint };

/** Guard batch: register the three AlihRegistry functions and whitelist AlihRegistry for each. */
export function guardBatch(pub: PublicClient, registry: Hex): Batch {
  const actions = (Object.keys(FN) as (keyof typeof FN)[]).flatMap((f) => [
    { actionType: GuardConfigActionType.REGISTER_FUNCTION, data: encodeRegisterFunction(pub, DEFS.guard, FN[f].sig, FN[f].op, [...FN[f].actions]) },
    { actionType: GuardConfigActionType.ADD_TARGET_TO_WHITELIST, data: encodeAddTargetToWhitelist(pub, DEFS.guard, sel(f), registry) },
  ]);
  return { handler: GC.GUARD_CONFIG_BATCH_META_SELECTOR, op: GC_OP.CONTROLLER_CONFIG_BATCH, exec: GC.GUARD_CONFIG_BATCH_EXECUTE_SELECTOR, params: guardConfigBatchExecutionParams(pub, DEFS.guard, actions), gas: 40_000_000n };
}

/** Role batch: OPERATOR = agent key; who may do what on each function and on its handler. */
export async function roleBatch(pub: PublicClient, agent: Hex): Promise<Batch> {
  const grant = (role: Hex, selector: Hex, actions: number[]) => ({
    actionType: RoleConfigActionType.ADD_FUNCTION_TO_ROLE,
    data: encodeAddFunctionToRole(pub, DEFS.rbac, role, { functionSelector: selector, grantedActionsBitmap: actions.reduce((b, a) => b | (1 << a), 0), handlerForSelectors: [selector] }),
  });
  const O = EngineBlox.OWNER_ROLE, B = EngineBlox.BROADCASTER_ROLE, P = OPERATOR_ROLE;
  const actions = [
    { actionType: RoleConfigActionType.CREATE_ROLE, data: await encodeCreateRole(pub, DEFS.rbac, 'OPERATOR', 1n) },
    { actionType: RoleConfigActionType.ADD_WALLET, data: await encodeAddWallet(pub, DEFS.rbac, P, agent) },
    // add a disclosure: agent signs, broadcaster submits, no delay
    grant(P, sel('add'), [A.SIGN_META_REQUEST_AND_APPROVE]),
    grant(P, GC.REQUEST_AND_APPROVE_EXECUTION_SELECTOR, [A.SIGN_META_REQUEST_AND_APPROVE]),
    grant(B, sel('add'), [A.EXECUTE_META_REQUEST_AND_APPROVE]),
    // remove a disclosure / change payTo: agent requests, owner approves after the lock, or cancels
    grant(P, sel('remove'), [A.EXECUTE_TIME_DELAY_REQUEST]),
    grant(P, sel('payTo'), [A.EXECUTE_TIME_DELAY_REQUEST]),
    grant(P, GC.EXECUTE_WITH_TIMELOCK_SELECTOR, [A.EXECUTE_TIME_DELAY_REQUEST]),
    grant(O, sel('remove'), [A.EXECUTE_TIME_DELAY_APPROVE, A.EXECUTE_TIME_DELAY_CANCEL]),
    grant(O, sel('payTo'), [A.EXECUTE_TIME_DELAY_APPROVE, A.EXECUTE_TIME_DELAY_CANCEL]),
  ];
  return { handler: RB.ROLE_CONFIG_BATCH_META_SELECTOR, op: RB_OP.ROLE_CONFIG_BATCH, exec: RB.ROLE_CONFIG_BATCH_EXECUTE_SELECTOR, params: roleConfigBatchExecutionParams(pub, DEFS.rbac, actions as any), gas: 60_000_000n };
}

/** An unsigned meta-transaction for `signer` plus the EIP-712 payload a wallet signs for it. */
export async function unsignedMeta(pub: PublicClient, chain: Chain, account: Hex, signer: Hex, b: Batch) {
  const gc = new GuardController(pub, undefined, account, chain);
  const params = await gc.createMetaTxParams(account, b.handler, A.SIGN_META_REQUEST_AND_APPROVE, await metaTxDeadlineFor(pub, 3600), 0n, signer);
  const meta = await new MetaTransactionSigner(pub, undefined, account, chain).createUnsignedMetaTransactionForNew(
    { requester: signer, target: account, value: 0n, gasLimit: b.gas, operationType: b.op, executionSelector: b.exec, executionParams: b.params }, params);
  return { meta, typedData: buildMetaTxTypedData(meta, account, chain.id) };
}

/** The operator's addDisclosure as a meta-transaction: target AlihRegistry, executed by the account. */
export function addDisclosureBatch(registry: Hex, node: Hex, account: Hex, expiresAt: bigint, consent: Hex): Batch & { target: Hex } {
  return { handler: GC.REQUEST_AND_APPROVE_EXECUTION_SELECTOR, op: opType('add'), exec: sel('add'), gas: 15_000_000n, target: registry,
    params: encodeFunctionData({ abi: regAbi, functionName: 'addDisclosure', args: [node, account, expiresAt, consent] }).replace(/^0x.{8}/, '0x') as Hex };
}

export async function unsignedExecution(pub: PublicClient, chain: Chain, account: Hex, signer: Hex, b: Batch & { target: Hex }) {
  const gc = new GuardController(pub, undefined, account, chain);
  const params = await gc.createMetaTxParams(account, b.handler, A.SIGN_META_REQUEST_AND_APPROVE, await metaTxDeadlineFor(pub, 3600), 0n, signer);
  const meta = await new MetaTransactionSigner(pub, undefined, account, chain).createUnsignedMetaTransactionForNew(
    { requester: signer, target: b.target, value: 0n, gasLimit: b.gas, operationType: b.op, executionSelector: b.exec, executionParams: b.params }, params);
  return { meta, typedData: buildMetaTxTypedData(meta, account, chain.id) };
}

/**
 * The broadcaster reviews what the agent signed before it pays to submit it (ParticleCS: "a broadcaster
 * that reviews the agent's result"). The only meta-tx an agent may hand it is addDisclosure on the
 * registry: no value, the add operation type, a consent that expires in the future and within a year, and a
 * 65-byte signature. Anything else (a removal or payTo change belongs on the time-locked path) is refused
 * here, before the chain would refuse it at a cost. Returns the reason, or null when it may be broadcast.
 */
export function reviewExec(p: { target: string; value: bigint; operationType: string; executionSelector: string; executionParams: string }, registry: string, now = Math.floor(Date.now() / 1000), treasury?: { address: string; cap: number; payees: string[] }): string | null {
  const t = treasury ?? (SEPOLIA_DEPLOY as any).treasury;
  if (t && p.target.toLowerCase() === t.address.toLowerCase()) return reviewPay(p, t);
  if (p.target.toLowerCase() !== registry.toLowerCase()) return 'target is not the AlihRegistry';
  if (p.value !== 0n) return 'carries value';
  if (p.executionSelector.toLowerCase() !== sel('add').toLowerCase()) return 'only addDisclosure may skip the time lock';
  if (p.operationType.toLowerCase() !== opType('add').toLowerCase()) return 'operation type is not ALIH_ADD_DISCLOSURE';
  try {
    const [, , expiresAt, sig] = decodeAbiParameters(parseAbiParameters('bytes32, address, uint256, bytes'), p.executionParams as Hex);
    if (expiresAt <= BigInt(now) || expiresAt > BigInt(now + 366 * 86400)) return 'consent expiry is in the past or more than a year out';
    if ((sig.length - 2) / 2 !== 65) return 'consent signature is not 65 bytes';
  } catch { return 'parameters do not decode as addDisclosure'; }
  return null;
}

/** Broadcaster submits a signed meta-tx; the mined receipt is checked for the INNER status too. */
export async function broadcast(pub: PublicClient, wallet: WalletClient, chain: Chain, account: Hex, kind: 'guard' | 'role' | 'exec' | 'recovery', meta: MetaTransaction, signature: Hex, gasRpc?: PublicClient) {
  if (kind === 'exec') {
    const p = meta.txRecord?.params as any;
    const why = p ? reviewExec(p, (SEPOLIA_DEPLOY as any).alihRegistry) : 'no transaction record';
    if (why) throw new Error(`broadcaster refused the meta-tx: ${why}`);
  }
  const functionName = { guard: 'guardConfigBatchRequestAndApprove', role: 'roleConfigBatchRequestAndApprove', exec: 'requestAndApproveExecution', recovery: 'updateRecoveryRequestAndApprove' }[kind];
  const data = encodeFunctionData({ abi: [...(ABIS as any).GuardController, ...(ABIS as any).RuntimeRBAC, ...(ABIS as any).SecureOwnable], functionName, args: [{ ...meta, signature }] });
  const from = wallet.account!.address;
  const req = { account: from, to: account, data };
  const gas = gasRpc ? (await gasRpc.estimateGas(req) * 13n) / 10n : await estimate(req);
  const hash = await wallet.sendTransaction({ ...req, account: wallet.account!, chain, gas });
  const rx = await pub.waitForTransactionReceipt({ hash });
  return { hash, status: rx.status, gasUsed: rx.gasUsed, inner: readInnerOutcomes(rx as any) };
}

/** The owner's meta-tx that makes `newRecovery` the account's recovery wallet (no time lock: owner-signed, broadcast). */
export const recoveryBatch = (newRecovery: Hex): Batch => ({
  handler: SECURITY_FUNCTION_SELECTORS.UPDATE_RECOVERY_META_SELECTOR as Hex, op: OPERATION_TYPES.RECOVERY_UPDATE as Hex,
  exec: SECURITY_FUNCTION_SELECTORS.UPDATE_RECOVERY_SELECTOR as Hex, params: encodeAbiParameters([{ type: 'address' }], [newRecovery]), gas: 3_000_000n,
});

// B4: a treasury (AlihTreasury) the account pays from. The agent signs `pay`, the broadcaster reviews and submits;
// the treasury itself enforces the cap and the payee allowlist, so a review the broadcaster skipped changes nothing.
export const PAY = { sig: 'pay(address,uint256,string)', op: 'ALIH_TREASURY_PAY' } as const;
const paySel = () => toFunctionSelector(PAY.sig) as Hex, payOp = () => keccak256(toHex(PAY.op));

export function treasuryGuardBatch(pub: PublicClient, treasury: Hex): Batch {
  const actions = [
    { actionType: GuardConfigActionType.REGISTER_FUNCTION, data: encodeRegisterFunction(pub, DEFS.guard, PAY.sig, PAY.op, [A.SIGN_META_REQUEST_AND_APPROVE, A.EXECUTE_META_REQUEST_AND_APPROVE]) },
    { actionType: GuardConfigActionType.ADD_TARGET_TO_WHITELIST, data: encodeAddTargetToWhitelist(pub, DEFS.guard, paySel(), treasury) },
  ];
  return { handler: GC.GUARD_CONFIG_BATCH_META_SELECTOR, op: GC_OP.CONTROLLER_CONFIG_BATCH, exec: GC.GUARD_CONFIG_BATCH_EXECUTE_SELECTOR, params: guardConfigBatchExecutionParams(pub, DEFS.guard, actions), gas: 20_000_000n };
}

export function treasuryRoleBatch(pub: PublicClient): Batch {
  const grant = (role: Hex, actions: number[]) => ({ actionType: RoleConfigActionType.ADD_FUNCTION_TO_ROLE,
    data: encodeAddFunctionToRole(pub, DEFS.rbac, role, { functionSelector: paySel(), grantedActionsBitmap: actions.reduce((b, a) => b | (1 << a), 0), handlerForSelectors: [paySel()] }) });
  const actions = [grant(OPERATOR_ROLE, [A.SIGN_META_REQUEST_AND_APPROVE]), grant(EngineBlox.BROADCASTER_ROLE, [A.EXECUTE_META_REQUEST_AND_APPROVE])];
  return { handler: RB.ROLE_CONFIG_BATCH_META_SELECTOR, op: RB_OP.ROLE_CONFIG_BATCH, exec: RB.ROLE_CONFIG_BATCH_EXECUTE_SELECTOR, params: roleConfigBatchExecutionParams(pub, DEFS.rbac, actions as any), gas: 20_000_000n };
}

export function payBatch(treasury: Hex, to: Hex, amount: bigint, memo: string): Batch & { target: Hex } {
  return { handler: GC.REQUEST_AND_APPROVE_EXECUTION_SELECTOR, op: payOp(), exec: paySel(), gas: 3_000_000n, target: treasury,
    params: encodeAbiParameters(parseAbiParameters('address, uint256, string'), [to, amount, memo]) };
}

/** The broadcaster's rule for `pay`: right op type, no value, an allowlisted payee, within the cap. */
export function reviewPay(p: { value: bigint; operationType: string; executionSelector: string; executionParams: string }, t: { cap: number; payees: string[] }): string | null {
  if (p.value !== 0n) return 'carries value';
  if (p.executionSelector.toLowerCase() !== paySel().toLowerCase() || p.operationType.toLowerCase() !== payOp().toLowerCase()) return 'only pay may run on the treasury';
  try {
    const [to, amount] = decodeAbiParameters(parseAbiParameters('address, uint256, string'), p.executionParams as Hex);
    if (!t.payees.some((x) => x.toLowerCase() === to.toLowerCase())) return 'payee is not on the allowlist';
    if (amount > BigInt(t.cap)) return `amount is over the cap of ${t.cap / 1e6} USDC`;
  } catch { return 'parameters do not decode as pay'; }
  return null;
}
