// Live ENSv2 reads (Sepolia) through UniversalResolverV2. Nothing is cached: when a business changes
// hands, the next read follows the name.
import sepoliaDeploy from '../../deployments/sepolia.json' with { type: 'json' };
import { createPublicClient, http, parseAbi, encodeFunctionData, decodeFunctionResult, namehash, toHex, getAddress, zeroAddress, type Hex } from 'viem';
import { sepolia } from 'viem/chains';
import { packetToBytes } from 'viem/ens';

export const SEPOLIA_RPC = process.env.SEPOLIA_RPC ?? 'https://ethereum-sepolia-rpc.publicnode.com';
// contracts-v2 07e55a0 (deployed 2026-10-01), checked with getCode on 3 Dec.
export const ENS = {
  registrar: '0xf633e7fc17e2bbe0d0965d18ec1821dcb754a3d3',
  ethRegistry: '0xd4ebcbbdf463c9c45784603db0ddd499bc44a8b4',
  universalResolver: '0x24e1d8e068620b647ca097f961a61055f4f42d72',
  factory: '0xda70306c98e97ece36f997a21368e53298572991',
  resolverImpl: '0x115eb53f0c60696633855f90b138178fb40b2b2c',
  userRegistryImpl: '0x9bd8a88719068d09ecee662f36c0e3856708366a',
  mockUsdc: '0x240b0316df57887dbbe58b586508b19e633a14aa',
  bloxFactory: '0xd0b7fb73518a6f02a06213c909ecb9f410c48da8',
} as const satisfies Record<string, Hex>;

export const sep = createPublicClient({ chain: sepolia, transport: http(SEPOLIA_RPC) });
const MIRROR = process.env.HEDERA_MIRROR_URL ?? 'https://testnet.mirrornode.hedera.com/api/v1';
const abi = parseAbi([
  'function resolve(bytes name, bytes data) view returns (bytes, address)',
  'function text(bytes32 node, string key) view returns (string)',
  'function data(bytes32 node, string key) view returns (bytes)',
  'function businessOf(bytes32 node) view returns (address controller, address agent, address resolver, address[] accounts, bool pruned)',
]);

/** ERC-7930 interoperable address, EVM chain: version 1, chain type 0000, chain ref, 20-byte address. */
export function erc7930(chainId: number, addr: string): Hex {
  let ref = chainId.toString(16);
  if (ref.length % 2) ref = '0' + ref;
  const len = (n: number) => n.toString(16).padStart(2, '0');
  return `0x00010000${len(ref.length / 2)}${ref}14${addr.toLowerCase().replace(/^0x/, '')}`;
}
export function from7930(v: Hex): { chainId: number; address: Hex } {
  const b = v.slice(2);
  const refLen = parseInt(b.slice(8, 10), 16);
  const chainId = parseInt(b.slice(10, 10 + refLen * 2), 16);
  const off = 10 + refLen * 2;
  const addrLen = parseInt(b.slice(off, off + 2), 16);
  if (b.slice(0, 8) !== '00010000' || addrLen !== 20) throw new Error(`not an EVM ERC-7930 address: ${v}`);
  return { chainId, address: getAddress('0x' + b.slice(off + 2, off + 42)) };
}

const REGISTRY = (sepoliaDeploy as any).alihRegistry as Hex;
async function resolverOf(name: string) {
  const [, , resolver] = await sep.readContract({ address: REGISTRY, abi, functionName: 'businessOf', args: [namehash(name)] });
  if (resolver === zeroAddress) throw new Error(`${name} is not an alih business`);
  return resolver;
}

async function record(name: string, fn: 'text' | 'data', key: string) {
  const call = encodeFunctionData({ abi, functionName: fn, args: [namehash(name), key] });
  const [[out, resolver], pinned] = await Promise.all([
    sep.readContract({ address: ENS.universalResolver, abi, functionName: 'resolve', args: [toHex(packetToBytes(name)), call] }),
    resolverOf(name),
  ]);
  // Only the resolver AlihRegistry deployed for this business may answer; a swapped resolver is refused.
  if (resolver.toLowerCase() !== pinned.toLowerCase()) throw new Error(`${name} resolves through ${resolver}, not its AlihRegistry resolver ${pinned}`);
  return decodeFunctionResult({ abi, functionName: fn, data: out }) as any;
}
export const textOf = (name: string, key: string): Promise<string> => record(name, 'text', key);
export const dataOf = (name: string, key: string): Promise<Hex> => record(name, 'data', key);

/** Hedera account id for an EVM address (an ECDSA alias). */
async function hederaAccount(evm: string) {
  const r = await fetch(`${MIRROR}/accounts/${evm}`);
  if (!r.ok) throw new Error(`no Hedera account for ${evm}`);
  return (await r.json()).account as string;
}

/** ENSIP-31 payment-preference, as the Hedera account x402 pays. */
export async function payTo(name: string) {
  const v = await dataOf(name, 'payment-preference');
  if (v === '0x') throw new Error(`${name} has no payment-preference`);
  const p = from7930(v);
  if (p.chainId !== 296) throw new Error(`${name} is paid on chain ${p.chainId}, not Hedera testnet`);
  return hederaAccount(p.address);
}

/**
 * ENSIP-28 accounts[296]: every account the name lists counts as related, proof or not. A listing
 * only ever lowers audited revenue, so dropping one whose proof lapsed would fail open.
 */
export async function disclosed(name: string) {
  const list = await dataOf(name, 'accounts[296]');
  const out: string[] = [];
  for (let i = 2; i + 64 <= list.length; i += 64) out.push(await hederaAccount(getAddress('0x' + list.slice(i + 24, i + 64))));
  return out;
}

/** The agent key that currently holds <name> (AlihRegistry), i.e. the only seller a buyer should pay. */
export async function agentOf(name: string) {
  const [, agent, resolver, , pruned] = await sep.readContract({ address: REGISTRY, abi, functionName: 'businessOf', args: [namehash(name)] });
  // A pruned or unknown business has no seller anyone should pay.
  if (pruned || resolver === zeroAddress) return null;
  return getAddress(agent);
}
