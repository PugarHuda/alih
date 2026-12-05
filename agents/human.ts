// The human co-signer. Decodes what the agent proposed and signs only a USDC transfer from the vault
// to beli that matches its memo; anything else is refused before the key is touched.
//   node agents/human.ts show <scheduleId>
//   node agents/human.ts approve <scheduleId>
import { ScheduleInfoQuery, TransferTransaction, Client, AccountId, PrivateKey } from '@hiero-ledger/sdk';
import { humanApprove, vaultId } from './shared/vault.ts';
import { USDC } from './shared/hedera.ts';

const [cmd, id] = process.argv.slice(2);
if (!/^0\.0\.\d+$/.test(id ?? '')) throw new Error('schedule id must look like 0.0.N');
const ops = Client.forTestnet().setOperator(AccountId.fromString(process.env.OPS_ACCOUNT_ID!), PrivateKey.fromStringECDSA(process.env.OPS_PRIVATE_KEY!.replace(/^0x/, '')));
const info = await new ScheduleInfoQuery().setScheduleId(id).execute(ops);
ops.close();
const tx = info.scheduledTransaction;
const moves: Record<string, number> = {};
let other = !(tx instanceof TransferTransaction) || tx.hbarTransfers.size > 0 || tx.nftTransfers.size > 0;
if (tx instanceof TransferTransaction) for (const [token, m] of tx.tokenTransfers) {
  if (token.toString() !== USDC) other = true;
  for (const [acct, amt] of m) moves[acct.toString()] = Number(amt.toString());
}
const beli = process.env.BELI_ACCOUNT_ID!;
const amount = moves[beli];
const m = /^alih top-up ([\d.]+) USDC for bid ([\d.]+) on ([a-z0-9-]+)\.alih\.eth$/.exec(info.scheduleMemo ?? '');
const ok = !other && Object.keys(moves).length === 2 && moves[vaultId()] === -amount && amount > 0 && !!m && Math.round(Number(m[1]) * 1e6) === amount;
console.log({ schedule: id, memo: info.scheduleMemo, transfers: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v / 1e6 + ' USDC'])), executed: !!info.executed, matches: ok });
if (cmd === 'approve') {
  if (!ok) throw new Error('refusing to sign: not a vault -> beli USDC top-up matching its memo');
  console.log('ScheduleSign:', await humanApprove(id));
}
process.exit(0);
