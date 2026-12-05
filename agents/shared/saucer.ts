// HBAR -> USDC on SaucerSwap V2 (testnet), our own swap: quote, then exactInput with a real minimum.
// The saucer-swap plugin sends amountOutMinimum = 0, so agents never use its swap tool (PLAN §4).
import { createPublicClient, createWalletClient, http, encodeFunctionData, encodePacked, parseAbi, defineChain } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { HASHIO, MIRROR } from './hedera.ts';

export const hederaTestnet = defineChain({
  id: 296, name: 'Hedera Testnet', nativeCurrency: { name: 'HBAR', symbol: 'HBAR', decimals: 18 },
  rpcUrls: { default: { http: [HASHIO] } },
});
export const pub = createPublicClient({ chain: hederaTestnet, transport: http() });

const long = (num: number) => `0x${num.toString(16).padStart(40, '0')}` as `0x${string}`;
export const WHBAR = long(15058), USDC_EVM = long(5449), ROUTER = long(1414040), QUOTER = long(1390002), POOL = long(9283328);
const FEE = 3000;
const PATH = encodePacked(['address', 'uint24', 'address'], [WHBAR, FEE, USDC_EVM]);

const quoterAbi = parseAbi(['function quoteExactInput(bytes path, uint256 amountIn) returns (uint256 amountOut, uint160[] sqrtPriceX96AfterList, uint32[] initializedTicksCrossedList, uint256 gasEstimate)']);
const routerAbi = parseAbi([
  'function exactInput((bytes path, address recipient, uint256 deadline, uint256 amountIn, uint256 amountOutMinimum) params) payable returns (uint256)',
  'function refundETH() payable',
  'function multicall(bytes[] data) payable returns (bytes[])',
]);

/** USDC (6 dp) out for `tinybar` HBAR in. */
export async function quote(tinybar: bigint): Promise<bigint> {
  const { result } = await pub.simulateContract({ address: QUOTER, abi: quoterAbi, functionName: 'quoteExactInput', args: [PATH, tinybar] });
  return result[0];
}

const poolAbi = parseAbi(['function observe(uint32[] secondsAgos) view returns (int56[] tickCumulatives, uint160[] secondsPerLiquidityCumulativeX128s)']);
export const MAX_DEVIATION_BPS = 200;

/**
 * Reference price: USDC (6 dp) per HBAR from the pool's time-weighted average tick. A spot quote can
 * be pushed within one block; a 30-minute TWAP cannot cheaply. token0 = USDC, token1 = WHBAR.
 */
export async function twapUsdcPerHbar(seconds = 1800): Promise<bigint> {
  const [cum] = await pub.readContract({ address: POOL, abi: poolAbi, functionName: 'observe', args: [[seconds, 0]] });
  const tick = Number(cum[1] - cum[0]) / seconds; // WHBAR raw per USDC raw = 1.0001^tick
  return BigInt(Math.floor(1e8 / 1.0001 ** tick));
}

/** Spot quote per HBAR, refused when it strays from the TWAP by more than MAX_DEVIATION_BPS. */
export async function checkedPrice() {
  const [spot, ref] = await Promise.all([quote(100_000_000n), twapUsdcPerHbar()]);
  const dev = Number(spot > ref ? spot - ref : ref - spot) / Number(ref);
  if (dev * 10_000 > MAX_DEVIATION_BPS) throw new Error(`spot ${spot} is ${(dev * 100).toFixed(2)}% from the 30-min TWAP ${ref}: refusing to price or swap`);
  return { spot, ref };
}

/** Swap with amountOutMinimum from the TWAP (not the spot quote), after the deviation check. */
export async function swapHbarForUsdc(privateKey: `0x${string}`, tinybar: bigint, slippageBps: number) {
  const { ref } = await checkedPrice();
  const out = await quote(tinybar);
  const min = (tinybar * ref * BigInt(10_000 - slippageBps)) / (100_000_000n * 10_000n);
  const account = privateKeyToAccount(privateKey);
  const params = { path: PATH, recipient: account.address, deadline: BigInt(Math.floor(Date.now() / 1000) + 600), amountIn: tinybar, amountOutMinimum: min };
  const data = encodeFunctionData({ abi: routerAbi, functionName: 'multicall', args: [[
    encodeFunctionData({ abi: routerAbi, functionName: 'exactInput', args: [params] }),
    encodeFunctionData({ abi: routerAbi, functionName: 'refundETH' }),
  ]] });
  const wallet = createWalletClient({ account, chain: hederaTestnet, transport: http() });
  // JSON-RPC value is in weibar (18 dp); the EVM sees tinybar (8 dp).
  const hash = await wallet.sendTransaction({ to: ROUTER, data, value: tinybar * 10n ** 10n, gas: 1_000_000n });
  const rx = await mirrorReceipt(hash);
  return { hash, result: rx.result, quoted: out, min };
}

/** Hashio receipts hang under viem; the mirror node is the source of truth anyway. */
export async function mirrorReceipt(hash: string, timeoutMs = 60_000): Promise<{ result: string; error_message?: string; timestamp: string }> {
  for (const end = Date.now() + timeoutMs; Date.now() < end; await new Promise((r) => setTimeout(r, 2000))) {
    const res = await fetch(`${MIRROR}/contracts/results/${hash}`);
    if (res.ok) {
      const rx = await res.json();
      if (rx.result !== 'SUCCESS') throw new Error(`${hash} ${rx.result} ${rx.error_message ?? ''}`);
      return rx;
    }
  }
  throw new Error(`no mirror record for ${hash}`);
}
