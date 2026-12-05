// Hedera clients for the four agents. Keys come from .env.hedera (never committed).
import { Client, PrivateKey, AccountId } from '@hiero-ledger/sdk';

process.loadEnvFile(new URL('../../.env.hedera', import.meta.url));

export const MIRROR = process.env.HEDERA_MIRROR_URL ?? 'https://testnet.mirrornode.hedera.com/api/v1';
export const HASHIO = 'https://testnet.hashio.io/api';
export const USDC = '0.0.5449';

export type Role = 'KOPI' | 'RAMAI' | 'BELI' | 'AUDIT' | 'DEPLOYER';

export function keyOf(role: Role) {
  const raw = process.env[`${role}_PRIVATE_KEY`]!;
  return role === 'DEPLOYER' ? PrivateKey.fromStringED25519(raw) : PrivateKey.fromStringECDSA(raw);
}

/** Caller closes `client` (an open client keeps the process alive). */
export function agent(role: Role) {
  const id = AccountId.fromString(process.env[`${role}_ACCOUNT_ID`]!);
  const key = keyOf(role);
  const raw = process.env[`${role}_PRIVATE_KEY`]!;
  return { id, key, client: Client.forTestnet().setOperator(id, key), evm: process.env[`${role}_EVM_ADDRESS`] as `0x${string}` | undefined, raw };
}
