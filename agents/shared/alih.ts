// AlihCourt + AlihMarket on Hedera testnet, for the agents.
import { createWalletClient, http, parseAbi, namehash, encodeFunctionData, type Hex } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { hederaTestnet, pub, mirrorReceipt, USDC_EVM } from './saucer.ts';
import { keyOf, type Role } from './hedera.ts';
import deployments from '../../deployments/hedera-testnet.json' with { type: 'json' };

export const COURT = (deployments as any).contracts.AlihCourt as Hex;
export const MARKET = (deployments as any).contracts.AlihMarket as Hex;
export const bizNode = (biz: string) => namehash(`${biz}.alih.eth`);

export const courtAbi = parseAbi([
  'function bond(bytes32 biz, uint256 amount)',
  'function unbond(bytes32 biz)',
  'function challenge(bytes32 biz, string payer, bytes32 verdictHash) returns (uint256)',
  'function resolve(uint256 id, bool proven, bytes[] sigs)',
  'function verdictDigest(uint256 id, bool proven) view returns (bytes32)',
  'function bonds(bytes32) view returns (address owner, uint256 amount, uint256 lockedUntil)',
  'function challengeCount() view returns (uint256)',
  'function challenges(uint256) view returns (bytes32 biz, address challenger, bytes32 verdictHash, string payer, bool open, bool proven)',
  'event Challenged(uint256 indexed id, bytes32 indexed biz, address indexed challenger, string payer, bytes32 verdictHash)',
  'event Resolved(uint256 indexed id, bytes32 indexed biz, bool proven, uint256 paid, address to)',
]);
export const marketAbi = parseAbi([
  'function list(bytes32 biz, uint256 window) returns (uint256)',
  'function bid(uint256 listing, uint256 amount) returns (uint256)',
  'function withdrawBid(uint256 id)',
  'function acceptBid(uint256 listing, uint256 bidId)',
  'function settle(uint256 listing)',
  'function listingCount() view returns (uint256)',
  'function listings(uint256) view returns (bytes32 biz, address seller, uint256 window, uint8 state, uint256 acceptedBid, uint256 settleAt, address schedule)',
  'function bids(uint256) view returns (uint256 listing, address buyer, uint256 amount, bool live)',
  'function activeListing(bytes32) view returns (uint256)',
]);
const erc20 = parseAbi(['function approve(address spender, uint256 amount) returns (bool)', 'function balanceOf(address) view returns (uint256)']);

export const pk = (role: Role | string) => {
  const raw = process.env[`${role}_PRIVATE_KEY`]!;
  return (raw.startsWith('0x') ? raw : `0x${raw}`) as Hex;
};

/** Send a contract call from an agent's ECDSA key; resolves once the mirror node has the result. */
export async function send(role: Role | string, to: Hex, abi: any, functionName: string, args: any[], gas = 1_500_000n) {
  const account = privateKeyToAccount(pk(role));
  const wallet = createWalletClient({ account, chain: hederaTestnet, transport: http() });
  const hash = await wallet.sendTransaction({ to, data: encodeFunctionData({ abi, functionName, args }), gas });
  const rx = await mirrorReceipt(hash, 120_000);
  return { hash, timestamp: rx.timestamp, rx };
}

export const read = (address: Hex, abi: any, functionName: string, args: any[] = []) =>
  pub.readContract({ address, abi, functionName, args }) as Promise<any>;

export const usdcBalance = (who: Hex) => read(USDC_EVM, erc20, 'balanceOf', [who]) as Promise<bigint>;
export const approveUsdc = (role: Role | string, spender: Hex, amount: bigint) => send(role, USDC_EVM, erc20, 'approve', [spender, amount], 800_000n);

/** A reviewer's signature on a verdict (EIP-191 over the court's digest). */
export async function signVerdict(role: Role | string, id: bigint, proven: boolean) {
  const digest = await read(COURT, courtAbi, 'verdictDigest', [id, proven]);
  return privateKeyToAccount(pk(role)).signMessage({ message: { raw: digest } });
}
