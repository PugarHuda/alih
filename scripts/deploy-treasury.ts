// Deploys AlihTreasury for beli's Bloxchain account on Sepolia (cap 2 USDC per payment; payee: audit.alih.eth's
// agent, which beli buys audits from) and funds it with 10 test USDC (the ENS registrar's mock USDC).
//   node scripts/deploy-treasury.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { createWalletClient, http, encodeDeployData, encodeFunctionData, parseAbi, type Hex } from 'viem';
import { sepolia } from 'viem/chains';
import { privateKeyToAccount } from 'viem/accounts';
import { sep, SEPOLIA_RPC } from '../agents/shared/ens.ts';
import { estimate } from '../agents/shared/blox.ts';
process.loadEnvFile(new URL('../.env.ops', import.meta.url));
const OUT = new URL('../deployments/sepolia.json', import.meta.url);
const d = JSON.parse(readFileSync(OUT, 'utf8'));
const ops = privateKeyToAccount(process.env.OPS_PRIVATE_KEY as Hex);
const w = createWalletClient({ account: ops, chain: sepolia, transport: http(SEPOLIA_RPC) });
const send = async (to: Hex | undefined, data: Hex) => { const gas = await estimate({ account: ops.address, ...(to ? { to } : {}), data } as any); const hash = await w.sendTransaction({ ...(to ? { to } : {}), data, gas } as any); const rx = await sep.waitForTransactionReceipt({ hash }); if (rx.status !== 'success') throw new Error(`reverted ${hash}`); return rx; };
const usdc = d.ens.mockUsdc as Hex, payee = d.businesses.audit.agent as Hex;
if (!d.treasury) {
  const art = JSON.parse(readFileSync(new URL('../contracts/out/AlihTreasury.sol/AlihTreasury.json', import.meta.url), 'utf8'));
  const rx = await send(undefined, encodeDeployData({ abi: art.abi, bytecode: art.bytecode.object, args: [usdc, d.bloxchain.beli, 2_000_000n, [payee]] }));
  d.treasury = { address: rx.contractAddress, tx: rx.transactionHash, account: d.bloxchain.beli, cap: 2_000_000, payees: [payee], token: usdc };
  writeFileSync(OUT, JSON.stringify(d, null, 2) + '\n');
}
if (!d.treasury.fundTx) {
  const rx = await send(usdc, encodeFunctionData({ abi: parseAbi(['function mint(address,uint256)']), functionName: 'mint', args: [d.treasury.address, 10_000_000n] }));
  d.treasury.fundTx = rx.transactionHash;
  writeFileSync(OUT, JSON.stringify(d, null, 2) + '\n');
}
console.log(d.treasury);
process.exit(0);
