// One-off: an ECDSA ops account for deployments (funded by the ED25519 deployer, so contract gas never
// lands in an agent's P&L) and two reviewer keys (second auditor, human). Written to .env.ops.
import { existsSync, writeFileSync } from 'node:fs';
import { AccountCreateTransaction, PrivateKey, Hbar } from '@hiero-ledger/sdk';
import { agent } from '../agents/shared/hedera.ts';

const out = new URL('../.env.ops', import.meta.url);
if (existsSync(out)) throw new Error('.env.ops exists');
const ops = PrivateKey.generateECDSA(), r2 = PrivateKey.generateECDSA(), human = PrivateKey.generateECDSA();
const d = agent('DEPLOYER');
const id = (await (await new AccountCreateTransaction().setECDSAKeyWithAlias(ops).setInitialBalance(new Hbar(150)).execute(d.client)).getReceipt(d.client)).accountId!.toString();
d.client.close();
const ev = (k: PrivateKey) => '0x' + k.publicKey.toEvmAddress();
writeFileSync(out, [
  `OPS_ACCOUNT_ID=${id}`, `OPS_EVM_ADDRESS=${ev(ops)}`, `OPS_PRIVATE_KEY=0x${ops.toStringRaw()}`,
  `REVIEWER2_EVM_ADDRESS=${ev(r2)}`, `REVIEWER2_PRIVATE_KEY=0x${r2.toStringRaw()}`,
  `HUMAN_EVM_ADDRESS=${ev(human)}`, `HUMAN_PRIVATE_KEY=0x${human.toStringRaw()}`, '',
].join('\n'), { mode: 0o600, flag: 'wx' }); // owner-only, never overwrite existing keys
console.log({ ops: id, opsEvm: ev(ops), reviewer2: ev(r2), human: ev(human) });
process.exit(0);
