// Hedera outcome -> ENS control. A sale settled on AlihMarket moves <biz>.alih.eth to the buyer; a
// proven challenge on AlihCourt prunes it. Each reviewer re-reads the outcome from the Hedera mirror
// node and signs only what it checked; ops submits once two of three have signed.
//   node agents/bridge.ts transfer <biz>     (signers: AUDIT + REVIEWER2)
//   node agents/bridge.ts prune <biz>
//   node agents/bridge.ts transfer2 <biz>    (AlihMarket2: after the earn-out has closed)
import { readFileSync, writeFileSync } from 'node:fs';
import { createPublicClient, createWalletClient, http, parseAbi, keccak256, encodeAbiParameters, decodeAbiParameters, toEventSelector, getAddress, encodeFunctionData, type Hex } from 'viem';
import { sepolia } from 'viem/chains';
import { privateKeyToAccount } from 'viem/accounts';
import { MARKET, COURT, bizNode, pk } from './shared/alih.ts';
import { SEPOLIA_RPC, erc7930, payTo } from './shared/ens.ts';
import { estimate } from './shared/blox.ts';
import { MIRROR } from './shared/hedera.ts';
import { TOPICS, submit } from './shared/hcs.ts';

process.loadEnvFile(new URL('../.env.ops', import.meta.url));
const OUT = new URL('../deployments/sepolia.json', import.meta.url);
const d = JSON.parse(readFileSync(OUT, 'utf8'));
const pub = createPublicClient({ chain: sepolia, transport: http(SEPOLIA_RPC) }) as any;
const reg = parseAbi([
  'function transferDigest(bytes32 node, address newController, address newAgent, bytes newPayTo, bytes32 hederaOutcome) view returns (bytes32)',
  'function pruneDigest(bytes32 node, bytes32 hederaOutcome) view returns (bytes32)',
  'function transferController(bytes32 node, address newController, address newAgent, bytes newPayTo, bytes32 hederaOutcome, bytes[] sigs)',
  'function prune(bytes32 node, bytes32 hederaOutcome, bytes[] sigs)',
  'function businessOf(bytes32 node) view returns (address controller, address agent, address resolver, address[] accounts, bool pruned)',
  'function usedOutcome(bytes32) view returns (bool)',
]);

async function logs(contract: Hex, signature: string) {
  const topic0 = toEventSelector(signature);
  const out: any[] = [];
  for (let url: string | null = `${MIRROR}/contracts/${contract}/results/logs?limit=100&order=asc`; url; ) {
    const page = await (await fetch(url)).json();
    out.push(...(page.logs ?? []).filter((l: any) => l.topics?.[0] === topic0));
    url = page.links?.next ? new URL(page.links.next, MIRROR).href : null;
  }
  return out;
}
const outcomeId = (kind: string, contract: Hex, id: bigint, hederaTx: Hex) =>
  keccak256(encodeAbiParameters([{ type: 'string' }, { type: 'address' }, { type: 'uint256' }, { type: 'bytes32' }], [`hedera:testnet ${kind}`, contract, id, hederaTx]));

/** The last Settled sale of <biz> on AlihMarket, read from the mirror node. */
async function settled(biz: string) {
  const l = (await logs(MARKET, 'Settled(uint256 indexed listing, bytes32 indexed biz, address seller, address buyer, uint256 price)')).filter((x) => x.topics[2] === bizNode(biz)).at(-1);
  if (!l) throw new Error(`${biz}: no settled sale on Hedera`);
  const [seller, buyer, price] = decodeAbiParameters([{ type: 'address' }, { type: 'address' }, { type: 'uint256' }], l.data);
  const listing = BigInt(l.topics[1]);
  return { listing, seller: getAddress(seller), buyer: getAddress(buyer), price, hederaTx: l.transaction_hash as Hex, at: l.timestamp, outcome: outcomeId('Settled', MARKET, listing, l.transaction_hash) };
}

const H2 = JSON.parse(readFileSync(new URL('../deployments/hedera-testnet.json', import.meta.url), 'utf8')).v2;

/** The last sale of <biz> on AlihMarket2 whose earn-out has closed. The seller runs the business through
 *  the earn-out (its revenue is what is being measured); the name moves once the holdback is decided. */
async function settled2(biz: string) {
  const M = H2.AlihMarket2 as Hex;
  const l = (await logs(M, 'Settled(uint256 indexed listing, bytes32 indexed biz, address seller, address buyer, uint256 paid, uint256 holdback)')).filter((x) => x.topics[2] === bizNode(biz)).at(-1);
  if (!l) throw new Error(`${biz}: no settled sale on AlihMarket2`);
  const [seller, buyer, paid, holdback] = decodeAbiParameters([{ type: 'address' }, { type: 'address' }, { type: 'uint256' }, { type: 'uint256' }], l.data);
  const listing = BigInt(l.topics[1]);
  const closed = (await logs(M, 'EarnoutResolved(uint256 indexed listing, uint256 auditedTinybar, bytes32 verdictHash, uint256 toSeller, uint256 toBuyer, bool byDefault)')).find((x) => BigInt(x.topics[1]) === listing);
  if (holdback > 0n && !closed) throw new Error(`${biz}: listing ${listing} is still in its earn-out`);
  return { listing, seller: getAddress(seller), buyer: getAddress(buyer), price: paid + holdback, hederaTx: (closed ?? l).transaction_hash as Hex, at: (closed ?? l).timestamp,
    outcome: outcomeId('EarnoutResolved', M, listing, (closed ?? l).transaction_hash) };
}

/** The last PROVEN challenge against <biz> on AlihCourt. */
async function proven(biz: string) {
  const l = (await logs(COURT, 'Resolved(uint256 indexed id, bytes32 indexed biz, bool proven, uint256 paid, address to)')).filter((x) => x.topics[2] === bizNode(biz))
    .filter((x) => decodeAbiParameters([{ type: 'bool' }, { type: 'uint256' }, { type: 'address' }], x.data)[0]).at(-1);
  if (!l) throw new Error(`${biz}: no proven challenge on Hedera`);
  const id = BigInt(l.topics[1]);
  return { challenge: id, hederaTx: l.transaction_hash as Hex, at: l.timestamp, outcome: outcomeId('Resolved', COURT, id, l.transaction_hash) };
}

/** Who the buyer is on Sepolia: its Hedera address is its agent key, and its Bloxchain account. */
function buyerParty(buyer: Hex) {
  const label = Object.keys(d.businesses).find((k) => d.businesses[k].agent.toLowerCase() === buyer.toLowerCase());
  if (!label || !d.bloxchain[label] || !d.bloxchain.setup?.[label]?.role) throw new Error(`buyer ${buyer} has no configured Bloxchain account`);
  return { label, controller: d.bloxchain[label] as Hex, agent: getAddress(buyer), payTo: erc7930(296, d.businesses[label].agent) };
}

const signAs = (reviewer: string, digest: Hex) => privateKeyToAccount(pk(reviewer)).signMessage({ message: { raw: digest } });

async function run(kind: 'transfer' | 'transfer2' | 'prune', biz: string) {
  const node = bizNode(biz);
  const reviewers = ['AUDIT', 'REVIEWER2'];
  let call: { fn: string; args: any[] }, record: any;
  if (kind === 'transfer' || kind === 'transfer2') {
    const s = kind === 'transfer' ? await settled(biz) : await settled2(biz);
    // Only the CURRENT holder's sale moves the name: a seller that already sold cannot sell it again.
    const [, agentNow] = await pub.readContract({ address: d.alihRegistry, abi: reg, functionName: 'businessOf', args: [node] });
    if (getAddress(agentNow) !== s.seller) throw new Error(`seller ${s.seller} is not ${biz}'s current agent ${agentNow}`);
    const p = buyerParty(s.buyer);
    // Each reviewer derives the digest from its own reads; any mismatch means no signature.
    const digest = await pub.readContract({ address: d.alihRegistry, abi: reg, functionName: 'transferDigest', args: [node, p.controller, p.agent, p.payTo, s.outcome] });
    const sigs = await Promise.all(reviewers.map((r) => signAs(r, digest)));
    call = { fn: 'transferController', args: [node, p.controller, p.agent, p.payTo, s.outcome, sigs] };
    record = { kind, biz, hedera: { listing: Number(s.listing), seller: s.seller, buyer: s.buyer, priceUsdc: Number(s.price) / 1e6, tx: s.hederaTx, at: s.at }, to: p, outcome: s.outcome, signers: reviewers };
  } else {
    const c = await proven(biz);
    // A verdict about an earlier owner must not prune the current one.
    // Compared on FILING time; only "never sold" passes, any other lookup error fails closed.
    const filed = (await logs(COURT, 'Challenged(uint256 indexed id, bytes32 indexed biz, address indexed challenger, string payer, bytes32 verdictHash)')).find((x) => BigInt(x.topics[1]) === c.challenge);
    if (!filed) throw new Error(`challenge ${c.challenge}: no Challenged event`);
    const lastSale = await settled(biz).catch((e) => { if (/no settled sale/.test(e.message)) return null; throw e; });
    if (lastSale && Number(lastSale.at) > Number(filed.timestamp)) throw new Error(`challenge ${c.challenge} was filed before ${biz}'s sale; it judged the previous owner`);
    const digest = await pub.readContract({ address: d.alihRegistry, abi: reg, functionName: 'pruneDigest', args: [node, c.outcome] });
    const sigs = await Promise.all(reviewers.map((r) => signAs(r, digest)));
    call = { fn: 'prune', args: [node, c.outcome, sigs] };
    record = { kind, biz, hedera: { challenge: Number(c.challenge), tx: c.hederaTx, at: c.at }, outcome: c.outcome, signers: reviewers };
  }
  if (await pub.readContract({ address: d.alihRegistry, abi: reg, functionName: 'usedOutcome', args: [record.outcome] })) throw new Error('outcome already applied');
  const ops = privateKeyToAccount(process.env.OPS_PRIVATE_KEY as Hex);
  const data = encodeFunctionData({ abi: reg, functionName: call.fn as any, args: call.args as any });
  const hash = await createWalletClient({ account: ops, chain: sepolia, transport: http(SEPOLIA_RPC) }).sendTransaction({ to: d.alihRegistry, data, gas: await estimate({ account: ops.address, to: d.alihRegistry, data }) });
  const rx = await pub.waitForTransactionReceipt({ hash });
  if (rx.status !== 'success') throw new Error(`${call.fn} reverted: ${hash}`);
  record.sepoliaTx = hash;
  // Read at the receipt's block: a load-balanced RPC can still answer from the block before it.
  const [controller, agentAddr, , accounts, pruned] = await pub.readContract({ address: d.alihRegistry, abi: reg, functionName: 'businessOf', args: [node], blockNumber: rx.blockNumber });
  if (kind !== 'prune') await new Promise((r) => setTimeout(r, 20_000)); // the resolver read below has no block pin; let the RPC catch up
  record.after = { controller, agent: agentAddr, accounts, pruned, payTo: kind !== 'prune' ? await payTo(`${biz}.alih.eth`).catch(() => null) : undefined };
  const n = JSON.parse(readFileSync(OUT, 'utf8'));
  (n.bridge ??= []).push(record);
  writeFileSync(OUT, JSON.stringify(n, null, 2) + '\n');
  if (TOPICS) await submit(TOPICS.decisions, 'AUDIT', { v: 1, agent: 'bridge', action: kind, biz: `${biz}.alih.eth`, hederaTx: record.hedera.tx, sepoliaTx: hash });
  console.log(JSON.stringify(record, (_, v) => (typeof v === 'bigint' ? v.toString() : v), 2));
}

const [kind, biz] = process.argv.slice(2);
if (kind !== 'transfer' && kind !== 'transfer2' && kind !== 'prune') throw new Error('usage: transfer <biz> | transfer2 <biz> | prune <biz>');
await run(kind, biz);
process.exit(0);
