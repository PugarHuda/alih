// Primary names (ENSIP-19 default reverse) for the agents whose names resolve to them: each agent key calls the
// Sepolia DefaultReverseRegistrar itself. Forward and reverse then agree, so wallets and explorers show the name.
// kopi.alih.eth also resolves to beli's agent since the sale, so that address takes beli.alih.eth; ramai is pruned.
//   node scripts/primary-names.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { createWalletClient, http, parseAbi, encodeFunctionData, type Hex } from 'viem';
import { sepolia } from 'viem/chains';
import { privateKeyToAccount } from 'viem/accounts';
import { sep, SEPOLIA_RPC } from '../agents/shared/ens.ts';
import { estimate } from '../agents/shared/blox.ts';
import { pk } from '../agents/shared/alih.ts';

const REVERSE = '0x4F382928805ba0e23B30cFB75fC9E848e82DFD47' as Hex;
const abi = parseAbi(['function setName(string name) returns (bytes32)']);
const OUT = new URL('../deployments/sepolia.json', import.meta.url);
const d = JSON.parse(readFileSync(OUT, 'utf8'));
d.primaryNames ??= {};
for (const [role, name] of [['AUDIT', 'audit.alih.eth'], ['BELI', 'beli.alih.eth']] as const) {
  if (d.primaryNames[name]) continue;
  const account = privateKeyToAccount(pk(role));
  const forward = await sep.getEnsAddress({ name });
  if (forward?.toLowerCase() !== account.address.toLowerCase()) { console.log(name, 'does not resolve to', account.address, '; skipped'); continue; }
  const data = encodeFunctionData({ abi, functionName: 'setName', args: [name] });
  const gas = await estimate({ account: account.address, to: REVERSE, data });
  const hash = await createWalletClient({ account, chain: sepolia, transport: http(SEPOLIA_RPC) }).sendTransaction({ to: REVERSE, data, gas });
  const rx = await sep.waitForTransactionReceipt({ hash });
  if (rx.status !== 'success') throw new Error(`setName reverted ${hash}`);
  d.primaryNames[name] = { address: account.address, tx: hash };
  writeFileSync(OUT, JSON.stringify(d, null, 2) + '\n');
  console.log(name, account.address, hash, 'reverse now:', await sep.getEnsName({ address: account.address }));
}
process.exit(0);
