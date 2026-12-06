// Every operation each Bloxchain account has recorded, read from the account itself (getTransaction by id, until
// the first empty id): what was asked, by whom, and how it ended. Cached five minutes per process.
import { parseAbi, toFunctionSelector, type Hex } from 'viem';
import { sep } from './ens.ts';

const abi = parseAbi(['function getTransaction(uint256 txId) view returns ((uint256 txId, uint256 releaseTime, uint8 status, (address requester, address target, uint256 value, uint256 gasLimit, bytes32 operationType, bytes4 executionSelector, bytes executionParams) params, bytes32 message, bytes result, (address recipient, uint256 nativeTokenAmount, address erc20TokenAddress, uint256 erc20TokenAmount) payment))']);
export const STATUS = ['undefined', 'pending', 'executing', 'paying', 'cancelled', 'completed', 'failed'];
const NAMES: Record<string, string> = Object.fromEntries([
  ['addDisclosure(bytes32,address,uint256,bytes)', 'add a disclosure'],
  ['removeDisclosure(bytes32,address)', 'remove a disclosure'],
  ['setPayTo(bytes32,bytes)', 'change the payee'],
].map(([sig, label]) => [toFunctionSelector(`function ${sig}`).toLowerCase(), label]));

export type Op = { account: string; label: string; txId: number; what: string; status: string; requester: string; releaseTime: number; timeLocked: boolean };
const LOCKED = new Set(['remove a disclosure', 'change the payee']);

/** Ops of one account; `owner` is the signer of time-locked approvals, needed as the view's caller. */
async function opsOf(label: string, account: Hex, owner: Hex): Promise<Op[]> {
  const out: Op[] = [];
  for (let id = 1n; id <= 30n; id++) {
    let t: any;
    try { t = await sep.readContract({ address: account, abi, functionName: 'getTransaction', args: [id], account: owner }); } catch { break; }
    if (Number(t.status) === 0) break;
    const what = NAMES[String(t.params.executionSelector).toLowerCase()] ?? 'configure the account (guard or roles)';
    out.push({ account, label, txId: Number(id), what, status: STATUS[Number(t.status)] ?? String(t.status), requester: t.params.requester, releaseTime: Number(t.releaseTime), timeLocked: LOCKED.has(what) });
  }
  return out;
}

let cache: { at: number; out: Promise<Op[]> } | null = null;
export function history(accounts: Record<string, Hex>, owner: Hex) {
  if (!cache || Date.now() - cache.at > 300_000) {
    cache = { at: Date.now(), out: Promise.all(Object.entries(accounts).map(([l, a]) => opsOf(l, a, owner))).then((x) => x.flat()) };
    cache.out.catch(() => { cache = null; });
  }
  return cache.out;
}
