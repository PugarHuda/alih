// Every alih verdict as an EAS attestation on Sepolia, next to the ENS names it is about. The attester is
// audit.alih.eth's own key; the recipient is the business's controller (its Bloxchain account); the data
// carries the ENS node, the window, claimed vs audited tinybar and the verdict hash the reviewers signed.
// Not revocable: a verdict stays on the record. Idempotent: done attestations are kept in sepolia.json.
//   node scripts/eas-attest.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { createWalletClient, http, parseAbi, encodeAbiParameters, parseAbiParameters, encodeFunctionData, keccak256, encodePacked, zeroAddress, zeroHash, decodeEventLog, type Hex } from 'viem';
import { sepolia } from 'viem/chains';
import { privateKeyToAccount } from 'viem/accounts';
import { sep } from '../agents/shared/ens.ts';
import { estimate } from '../agents/shared/blox.ts';
import { pk } from '../agents/shared/alih.ts';

const EAS = '0xC2679fBD37d54388Ce493F1DB75320D236e1815e' as Hex;
const SCHEMAS = '0x0a7E2Ff54e76B8E6659aedc9103FB21c038050D0' as Hex;
const SCHEMA = 'bytes32 node,string name,string hederaAccount,uint64 fromTs,uint64 toTs,uint256 claimedTinybar,uint256 auditedTinybar,bytes32 verdictHash,string kind,string hederaTx';
const SEP = new URL('../deployments/sepolia.json', import.meta.url);
const HED = JSON.parse(readFileSync(new URL('../deployments/hedera-testnet.json', import.meta.url), 'utf8'));
const VERDICTS = JSON.parse(readFileSync(new URL('../deployments/verdicts.json', import.meta.url), 'utf8'));
const S = JSON.parse(readFileSync(SEP, 'utf8'));
S.eas ??= { eas: EAS, schemaRegistry: SCHEMAS, schema: SCHEMA, attestations: {} };
const save = () => writeFileSync(SEP, JSON.stringify(S, null, 2) + '\n');

const account = privateKeyToAccount(pk('AUDIT'));
const wallet = createWalletClient({ account, chain: sepolia, transport: http(process.env.SEPOLIA_RPC ?? 'https://ethereum-sepolia-rpc.publicnode.com') });
async function tx(to: Hex, data: Hex) {
  const gas = await estimate({ account: account.address, to, data });
  const hash = await wallet.sendTransaction({ to, data, gas });
  const rx = await sep.waitForTransactionReceipt({ hash });
  if (rx.status !== 'success') throw new Error(`reverted ${hash}`);
  return rx;
}

const schemaAbi = parseAbi(['function register(string schema, address resolver, bool revocable) returns (bytes32)', 'function getSchema(bytes32 uid) view returns ((bytes32 uid, address resolver, bool revocable, string schema))']);
const easAbi = parseAbi([
  'function attest((bytes32 schema, (address recipient, uint64 expirationTime, bool revocable, bytes32 refUID, bytes data, uint256 value) data)) payable returns (bytes32)',
  'event Attested(address indexed recipient, address indexed attester, bytes32 uid, bytes32 indexed schemaUID)',
]);

// The schema uid is fixed by its fields, resolver and revocability.
const uid = keccak256(encodePacked(['string', 'address', 'bool'], [SCHEMA, zeroAddress, false]));
if ((await sep.readContract({ address: SCHEMAS, abi: schemaAbi, functionName: 'getSchema', args: [uid] })).uid === zeroHash) {
  const rx = await tx(SCHEMAS, encodeFunctionData({ abi: schemaAbi, functionName: 'register', args: [SCHEMA, zeroAddress, false] }));
  S.eas.schemaTx = rx.transactionHash;
}
S.eas.schemaUid = uid; save();

type V = { key: string; biz: string; hederaAccount: string; from: string; to: string; claimed: number; audited: number; verdictHash: Hex; kind: string; hederaTx: string };
const verdicts: V[] = [];
for (const [id, v] of Object.entries<any>(VERDICTS)) {
  verdicts.push({ key: `court-${id}`, biz: v.biz, hederaAccount: v.audit.business, from: v.window.from, to: v.window.to, claimed: v.audit.claimed, audited: v.audit.audited,
    verdictHash: v.verdictHash, kind: 'AlihCourt challenge: proven', hederaTx: v.challengeTx });
}
const e = HED.v2?.demo?.verdict;
if (e && HED.v2.demo.resolve) {
  verdicts.push({ key: 'earnout-kopi', biz: 'kopi', hederaAccount: e.business, from: e.from, to: e.to, claimed: e.claimed, audited: e.audited,
    verdictHash: e.verdictHash, kind: 'AlihMarket2 earn-out', hederaTx: HED.v2.demo.resolve.tx });
}
const e2 = HED.v2?.round2?.verdict;
if (e2 && HED.v2.round2.resolve) {
  verdicts.push({ key: 'earnout-kopi-2', biz: 'kopi', hederaAccount: e2.business, from: e2.from, to: e2.to, claimed: e2.claimed, audited: e2.audited,
    verdictHash: e2.verdictHash, kind: 'AlihMarket2 earn-out (beli bought back)', hederaTx: HED.v2.round2.resolve.tx });
}

for (const v of verdicts) {
  if (S.eas.attestations[v.key]) continue;
  const b = S.businesses[v.biz];
  const data = encodeAbiParameters(parseAbiParameters(SCHEMA), [b.node, b.name, v.hederaAccount, BigInt(v.from), BigInt(v.to), BigInt(v.claimed), BigInt(v.audited), v.verdictHash, v.kind, v.hederaTx]);
  const rx = await tx(EAS, encodeFunctionData({ abi: easAbi, functionName: 'attest', args: [{ schema: uid, data: { recipient: b.controller, expirationTime: 0n, revocable: false, refUID: zeroHash, data, value: 0n } }] }));
  const log = rx.logs.find((l) => l.address.toLowerCase() === EAS.toLowerCase())!;
  const { args } = decodeEventLog({ abi: easAbi, data: log.data, topics: log.topics }) as any;
  S.eas.attestations[v.key] = { uid: args.uid, tx: rx.transactionHash, biz: v.biz, kind: v.kind, verdictHash: v.verdictHash };
  save();
  console.log(v.key, args.uid, `https://sepolia.easscan.org/attestation/view/${args.uid}`);
}
process.exit(0);
