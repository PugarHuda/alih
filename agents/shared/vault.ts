// beli's vault: a Hedera account whose key is a 2-of-2 KeyList (agent key + human key). The agent
// can only PROPOSE moving vault USDC to its hot wallet (native ScheduleCreate); nothing moves until
// the human adds a ScheduleSign. Unsigned, the schedule expires.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import {
  AccountCreateTransaction, KeyList, Hbar, TransferTransaction, ScheduleCreateTransaction, ScheduleSignTransaction,
  PrivateKey, Client, AccountId, Timestamp,
} from '@hiero-ledger/sdk';
import { agent, keyOf, MIRROR, USDC } from './hedera.ts';

process.loadEnvFile(new URL('../../.env.ops', import.meta.url));
const DEPLOY = new URL('../../deployments/hedera-testnet.json', import.meta.url);
const humanKey = () => PrivateKey.fromStringECDSA(process.env.HUMAN_PRIVATE_KEY!.replace(/^0x/, ''));
export const vaultId = () => JSON.parse(readFileSync(DEPLOY, 'utf8')).vault?.account as string;

export async function createVault() {
  const beli = agent('BELI');
  const key = new KeyList([keyOf('BELI').publicKey, humanKey().publicKey], 2);
  const rx = await (await new AccountCreateTransaction().setKeyWithoutAlias(key).setInitialBalance(new Hbar(5))
    .setMaxAutomaticTokenAssociations(5).setAccountMemo('beli.alih.eth vault: 2-of-2 agent + human').execute(beli.client)).getReceipt(beli.client);
  beli.client.close();
  const id = rx.accountId!.toString();
  const d = JSON.parse(readFileSync(DEPLOY, 'utf8'));
  d.vault = { account: id, key: '2-of-2 KeyList: beli agent key + human key', human: process.env.HUMAN_EVM_ADDRESS };
  writeFileSync(DEPLOY, JSON.stringify(d, null, 2) + '\n');
  return id;
}

export async function fundVault(usdc: number) {
  const beli = agent('BELI');
  const amt = Math.round(usdc * 1e6);
  await (await new TransferTransaction().addTokenTransfer(USDC, beli.id, -amt).addTokenTransfer(USDC, vaultId(), amt).execute(beli.client)).getReceipt(beli.client);
  beli.client.close();
}

/** The agent proposes: vault -> beli hot wallet. Signed by the agent's half of the key only. */
export async function proposeTopUp(usdc: number, memo: string) {
  if (memo.length > 100) throw new Error('memo over 100 bytes');
  const beli = agent('BELI');
  const amt = Math.round(usdc * 1e6);
  const inner = new TransferTransaction().addTokenTransfer(USDC, vaultId(), -amt).addTokenTransfer(USDC, beli.id, amt);
  const tx = await new ScheduleCreateTransaction().setScheduledTransaction(inner).setScheduleMemo(memo)
    .setExpirationTime(Timestamp.fromDate(new Date(Date.now() + 2 * 3600_000))).freezeWith(beli.client).sign(keyOf('BELI'));
  const rx = await (await tx.execute(beli.client)).getReceipt(beli.client);
  beli.client.close();
  return rx.scheduleId!.toString();
}

/** The human co-signs. The fee is paid by the ops account; the signature that matters is the human's. */
export async function humanApprove(scheduleId: string) {
  const ops = Client.forTestnet().setOperator(AccountId.fromString(process.env.OPS_ACCOUNT_ID!), PrivateKey.fromStringECDSA(process.env.OPS_PRIVATE_KEY!.replace(/^0x/, '')));
  const tx = await new ScheduleSignTransaction().setScheduleId(scheduleId).freezeWith(ops).sign(humanKey());
  const rx = await (await tx.execute(ops)).getReceipt(ops);
  ops.close();
  return rx.status.toString();
}

/** The memo binds a top-up to one bid: business, bid amount, and the exact excess over the cap. */
export const topUpMemo = (biz: string, bid: number, excess: number) => `alih top-up ${excess} USDC for bid ${bid} on ${biz}.alih.eth`;
export const excessOver = (bid: number, cap: number) => Math.ceil((bid - cap) * 1e6) / 1e6;

const USED = new URL('../../deployments/approvals-used.json', import.meta.url);
const used = (): string[] => (existsSync(USED) ? JSON.parse(readFileSync(USED, 'utf8')) : []);
export const markUsed = (id: string) => writeFileSync(USED, JSON.stringify([...new Set([...used(), id])], null, 1) + '\n');

/**
 * Approved for THIS bid = executed, never used before, memo names this business and bid, carries the
 * human's signature, and moved exactly the excess from the vault to beli.
 */
export async function approvedTopUp(scheduleId: string, biz: string, bid: number, cap: number) {
  if (!/^0\.0\.\d+$/.test(scheduleId) || used().includes(scheduleId)) return false;
  const excess = excessOver(bid, cap);
  const s = await (await fetch(`${MIRROR}/schedules/${scheduleId}`)).json();
  if (!s.executed_timestamp || s.memo !== topUpMemo(biz, bid, excess)) return false;
  const humanPub = Buffer.from(humanKey().publicKey.toBytesRaw()).toString('hex');
  if (!s.signatures?.some((x: any) => Buffer.from(x.public_key_prefix, 'base64').toString('hex') === humanPub)) return false;
  const t = (await (await fetch(`${MIRROR}/transactions?timestamp=${s.executed_timestamp}`)).json()).transactions?.[0];
  const moved = (acct: string) => (t?.token_transfers ?? []).filter((x: any) => x.token_id === USDC && x.account === acct).reduce((a: number, x: any) => a + x.amount, 0);
  const amt = Math.round(excess * 1e6);
  return t?.result === 'SUCCESS' && moved(vaultId()) === -amt && moved(process.env.BELI_ACCOUNT_ID!) === amt;
}
