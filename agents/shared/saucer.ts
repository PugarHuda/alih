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
export const WHBAR = long(15058), USDC_EVM = long(5449), ROUTER = long(1414040), QUOTER = long(1390002);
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

/** Swap with amountOutMinimum = quote * (1 - slippageBps/1e4). Returns tx hash. */
export async function swapHbarForUsdc(privateKey: `0x${string}`, tinybar: bigint, slippageBps: number) {
  const out = await quote(tinybar);
  const min = (out * BigInt(10_000 - slippageBps)) / 10_000n;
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
