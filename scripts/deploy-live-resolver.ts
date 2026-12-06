// Deploys AlihLiveResolver (CCIP-read, ENSIP-10) on Sepolia from the ops key. Its signer is the attestation key.
//   node scripts/deploy-live-resolver.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { createWalletClient, http, encodeDeployData, type Hex } from 'viem';
import { sepolia } from 'viem/chains';
import { privateKeyToAccount } from 'viem/accounts';
import { sep, SEPOLIA_RPC } from '../agents/shared/ens.ts';
import { estimate } from '../agents/shared/blox.ts';
process.loadEnvFile(new URL('../.env.ops', import.meta.url));
process.loadEnvFile(new URL('../.env.attest', import.meta.url));
const OUT = new URL('../deployments/sepolia.json', import.meta.url);
const d = JSON.parse(readFileSync(OUT, 'utf8'));
if (d.liveResolver) { console.log('already', d.liveResolver); process.exit(0); }
const art = JSON.parse(readFileSync(new URL('../contracts/out/AlihLiveResolver.sol/AlihLiveResolver.json', import.meta.url), 'utf8'));
const signer = privateKeyToAccount(process.env.ATTEST_PRIVATE_KEY as Hex).address;
const url = 'https://alih-sooty.vercel.app/ccip/{sender}/{data}.json';
const ops = privateKeyToAccount(process.env.OPS_PRIVATE_KEY as Hex);
const data = encodeDeployData({ abi: art.abi, bytecode: art.bytecode.object, args: [url, signer] });
const gas = await estimate({ account: ops.address, data } as any);
const hash = await createWalletClient({ account: ops, chain: sepolia, transport: http(SEPOLIA_RPC) }).sendTransaction({ data, gas });
const rx = await sep.waitForTransactionReceipt({ hash });
if (rx.status !== 'success' || !rx.contractAddress) throw new Error(`deploy failed ${hash}`);
d.liveResolver = rx.contractAddress; d.liveResolverTx = hash; d.liveResolverSigner = signer;
writeFileSync(OUT, JSON.stringify(d, null, 2) + '\n');
console.log({ liveResolver: rx.contractAddress, tx: hash, signer });
process.exit(0);
