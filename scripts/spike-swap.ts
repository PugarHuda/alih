import { quote, swapHbarForUsdc } from '../agents/shared/saucer.ts';
import { agent } from '../agents/shared/hedera.ts';
const tiny = 100_000_000n; // 1 HBAR
console.log('quote 1 HBAR ->', Number(await quote(tiny)) / 1e6, 'USDC');
if (process.argv[2] === '--swap') console.log(await swapHbarForUsdc(`0x${agent('BELI').raw.replace(/^0x/, '')}`, tiny, 100));
