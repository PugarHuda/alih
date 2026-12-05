// One-off: create beli's 2-of-2 vault and move USDC into it (beli swaps HBAR for it through the kit).
import { createVault, fundVault, vaultId } from '../agents/shared/vault.ts';
import { runTool, TOOLS } from '../agents/shared/kit.ts';
const usdc = Number(process.argv[2] ?? 15);
const id = vaultId() ?? (await createVault());
console.log('vault', id);
for (let i = 0; i < 2; i++) console.log((await runTool('BELI', TOOLS.swap, { hbar: 5, slippageBps: 100 })).raw);
await fundVault(usdc);
console.log('funded', usdc, 'USDC');
process.exit(0);
