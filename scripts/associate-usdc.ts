// One-off: associate USDC 0.0.5449 (SaucerSwap testnet pool token) to every agent account.
import { TokenAssociateTransaction } from '@hiero-ledger/sdk';
import { agent, USDC, type Role } from '../agents/shared/hedera.ts';

for (const role of ['KOPI', 'RAMAI', 'BELI', 'AUDIT'] as Role[]) {
  const a = agent(role);
  try {
    const rx = await (await new TokenAssociateTransaction().setAccountId(a.id).setTokenIds([USDC]).execute(a.client)).getReceipt(a.client);
    console.log(role, a.id.toString(), rx.status.toString());
  } catch (e) {
    console.log(role, a.id.toString(), String(e).includes('ALREADY_ASSOCIATED') ? 'already associated' : String(e));
  }
  a.client.close();
}
