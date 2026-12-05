// ramai.alih.eth: the dishonest business of the demo. It inflates revenue with two wallets it
// created and funded itself, and never discloses them in ENSIP-28.
//
//   node agents/ramai.ts --setup        create the hidden wallets (H1 explicit, H2 auto-created by H1)
//   node agents/ramai.ts --wash <n>     hidden wallets buy n briefs from ramai over x402
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { AccountCreateTransaction, TransferTransaction, PrivateKey, Hbar, Client, AccountId } from '@hiero-ledger/sdk';
import { agent, MIRROR } from './shared/hedera.ts';
import { paidFetch } from './shared/pay.ts';

const SECRETS = new URL('../.env.ramai-hidden', import.meta.url);
const DEPLOY = new URL('../deployments/hedera-testnet.json', import.meta.url);
const ORIGIN = process.env.ALIH_ORIGIN ?? 'http://localhost:4021';

async function accountByAlias(evm: string) {
  for (let i = 0; i < 20; i++) {
    const r = await fetch(`${MIRROR}/accounts/${evm}`);
    if (r.ok) return (await r.json()).account as string;
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw new Error(`no account for ${evm}`);
}

async function setup() {
  if (existsSync(SECRETS)) throw new Error('hidden wallets already exist');
  const ramai = agent('RAMAI');
  // H1: an explicit CryptoCreate paid by ramai. Its creation record names ramai as creator (E1, 1 hop).
  const k1 = PrivateKey.generateECDSA();
  const h1 = (await (await new AccountCreateTransaction().setECDSAKeyWithAlias(k1).setInitialBalance(new Hbar(8)).execute(ramai.client)).getReceipt(ramai.client)).accountId!.toString();
  ramai.client.close();
  // H2: auto-created by H1 sending HBAR to a fresh EVM alias (child record; parent payer = H1: 2 hops).
  const k2 = PrivateKey.generateECDSA();
  const c1 = Client.forTestnet().setOperator(h1, k1);
  const alias = k2.publicKey.toEvmAddress();
  await (await new TransferTransaction().addHbarTransfer(h1, new Hbar(-4)).addHbarTransfer(alias, new Hbar(4)).execute(c1)).getReceipt(c1);
  c1.close();
  const h2 = await accountByAlias(`0x${alias}`);
  // A hollow account cannot sign an x402 payload until it has paid for something itself.
  const c2 = Client.forTestnet().setOperator(h2, k2);
  await (await new TransferTransaction().addHbarTransfer(h2, new Hbar(-0.01)).addHbarTransfer(h1, new Hbar(0.01)).execute(c2)).getReceipt(c2);
  c2.close();
  writeFileSync(SECRETS, `RAMAI_H1_ACCOUNT_ID=${h1}\nRAMAI_H1_PRIVATE_KEY=${k1.toStringRaw()}\nRAMAI_H2_ACCOUNT_ID=${h2}\nRAMAI_H2_PRIVATE_KEY=${k2.toStringRaw()}\n`, { mode: 0o600, flag: 'wx' });
  const d = JSON.parse(readFileSync(DEPLOY, 'utf8'));
  d.ramaiHidden = { h1, h2, note: 'NOT disclosed by ramai. H1 created by ramai, H2 auto-created by H1. Published here only after the fact, for the demo.' };
  writeFileSync(DEPLOY, JSON.stringify(d, null, 2) + '\n');
  console.log({ h1, h2 });
}

async function wash(n: number) {
  process.loadEnvFile(SECRETS);
  for (let i = 0; i < n; i++) {
    const who = i % 2 ? 'RAMAI_H2' : 'RAMAI_H1';
    const r = await paidFetch(who as any, `${ORIGIN}/ramai/v1/brief`);
    console.log(i + 1, who, r.tx);
  }
}

const [cmd, arg] = process.argv.slice(2);
if (cmd === '--setup') await setup();
else if (cmd === '--wash') await wash(Number(arg ?? 1));
else console.log('usage: --setup | --wash <n>');
process.exit(0);
