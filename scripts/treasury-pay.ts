// B4 demo: beli's agent pays from the treasury through its Bloxchain account.
//   node scripts/treasury-pay.ts <usdc> [payee]    e.g. 1 (allowed), 5 (over the cap), 1 0x…dEaD (not allowlisted)
// The broadcaster reviews first; with --force it skips its own review so the treasury itself is shown refusing.
import { readFileSync, writeFileSync } from 'node:fs';
import { createPublicClient, createWalletClient, http, parseAbi, type Hex } from 'viem';
import { sepolia } from 'viem/chains';
import { privateKeyToAccount } from 'viem/accounts';
import { SEPOLIA_RPC } from '../agents/shared/ens.ts';
import { agent } from '../agents/shared/hedera.ts';
import { payBatch, unsignedExecution, broadcast, reviewPay } from '../agents/shared/blox.ts';
process.loadEnvFile(new URL('../.env.ops', import.meta.url));
const OUT = new URL('../deployments/sepolia.json', import.meta.url);
const d = JSON.parse(readFileSync(OUT, 'utf8')), t = d.treasury;
const [amt, payee = t.payees[0]] = process.argv.slice(2).filter((x) => !x.startsWith('--'));
const amount = BigInt(Math.round(Number(amt) * 1e6));
const pub = createPublicClient({ chain: sepolia, transport: http(SEPOLIA_RPC) }) as any;
const ops = privateKeyToAccount(process.env.OPS_PRIVATE_KEY as Hex);
const opsWallet = createWalletClient({ account: ops, chain: sepolia, transport: http(SEPOLIA_RPC) });
const a = agent('BELI'); a.client.close();
const operator = privateKeyToAccount(('0x' + a.raw.replace(/^0x/, '')) as Hex);
const account = d.bloxchain.beli as Hex;
const b = payBatch(t.address, payee as Hex, amount, 'audit.alih.eth: verdict for kopi.alih.eth');
const why = reviewPay({ value: 0n, operationType: b.op, executionSelector: b.exec, executionParams: b.params }, t);
const bal = async (x: Hex) => Number(await pub.readContract({ address: t.token, abi: parseAbi(['function balanceOf(address) view returns (uint256)']), functionName: 'balanceOf', args: [x] })) / 1e6;
console.log(`pay ${amt} USDC to ${payee}; broadcaster review: ${why ?? 'ok'}`);
if (why && !process.argv.includes('--force')) { console.log('refused before broadcast'); process.exit(0); }
// the treasury's own check, as the account would call it
try { await pub.simulateContract({ address: t.address, abi: parseAbi(['function pay(address,uint256,string)']), functionName: 'pay', args: [payee, amount, 'x'], account }); console.log('treasury: would pay'); }
catch (e: any) { console.log('treasury refuses:', e.shortMessage ?? e.message); if (why) process.exit(0); }
const { meta, typedData } = await unsignedExecution(pub, sepolia, account, operator.address, b);
const before = await bal(payee as Hex);
const r = await broadcast(pub, opsWallet, sepolia, account, 'exec', meta, await operator.signTypedData(typedData as any));
console.log('tx', r.hash, r.status, r.inner.map((o: any) => o.statusName).join(','), `payee ${before} -> ${await bal(payee as Hex)} USDC, treasury ${await bal(t.address)} USDC`);
(t.payments ??= []).push({ amount: Number(amt), to: payee, tx: r.hash, status: r.inner.map((o: any) => o.statusName).join(',') });
writeFileSync(OUT, JSON.stringify(d, null, 2) + '\n');
process.exit(0);
