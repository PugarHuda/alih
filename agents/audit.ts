// audit.alih.eth: runs the verifier on a business, publishes the verdict hash to HCS, challenges the
// bond on AlihCourt when undisclosed related payers are proven, and collects reviewer signatures.
//
//   node agents/audit.ts run <biz>                 verifier only
//   node agents/audit.ts challenge <biz>           verdict to HCS + challenge (deposit from own HBAR)
//   node agents/audit.ts sign <REVIEWER> <id> <proven>   a reviewer re-runs the verifier and signs
//   node agents/audit.ts resolve <id> <proven> <sig> <sig> [sig]
import { privateKeyToAccount } from 'viem/accounts';
import { keccak256, toBytes } from 'viem';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { audit as runAudit, mirror, hashOf } from '../verifier/pnl.ts';
import { checkedPrice, swapHbarForUsdc } from './shared/saucer.ts';
import { COURT, courtAbi, bizNode, send, read, usdcBalance, approveUsdc, pk, signVerdict } from './shared/alih.ts';
import { accountOf, disclosedOf } from './shared/directory.ts';
import { submit, TOPICS } from './shared/hcs.ts';
import { SINCE } from './beli.ts';

process.loadEnvFile(new URL('../.env.ops', import.meta.url));
const VERDICTS = new URL('../deployments/verdicts.json', import.meta.url);
const MAX_DEPOSIT_SWAP_TINYBAR = 200_000_000n; // 2 HBAR
const CHALLENGED = keccak256(toBytes('Challenged(uint256,bytes32,address,string,bytes32)'));

export async function run(biz: string, to = String(Math.floor(Date.now() / 1000))) {
  const business = await accountOf(biz);
  const a = await runAudit(mirror(), { business, disclosed: await disclosedOf(biz), from: SINCE, to });
  return { a, hash: hashOf(a) as `0x${string}` };
}

export async function challenge(biz: string) {
  const { a, hash } = await run(biz);
  if (!a.evidence.length) return console.log(`${biz}: nothing proven, no challenge`), null;
  const seq = TOPICS ? await submit(TOPICS.decisions, 'AUDIT', {
    v: 1, agent: 'audit', action: 'verdict', biz: `${biz}.alih.eth`, verdictHash: hash, window: a.window,
    claimedHbar: a.claimed / 1e8, auditedHbar: a.audited / 1e8, evidence: a.evidence.map((e) => ({ type: e.type, payer: e.payer })),
  }) : null;
  const me = privateKeyToAccount(pk('AUDIT')).address;
  const deposit = 500_000n;
  if ((await usdcBalance(me)) < deposit) {
    const { ref } = await checkedPrice(); // TWAP-checked
    const tinybar = (deposit * 100_000_000n * 105n) / (ref * 100n);
    if (ref === 0n || tinybar > MAX_DEPOSIT_SWAP_TINYBAR) throw new Error(`deposit swap of ${tinybar} tinybar is over the cap`);
    const s = await swapHbarForUsdc(pk('AUDIT'), tinybar, 100);
    console.log('swap for deposit', s.hash);
  }
  await approveUsdc('AUDIT', COURT, deposit);
  const payers = a.evidence.map((e) => e.payer).join(',');
  const r = await send('AUDIT', COURT, courtAbi, 'challenge', [bizNode(biz), payers, hash]);
  // The id is the one the court emitted for this transaction, not a count read before it.
  const ev = (r.rx as any).logs.find((l: any) => l.topics?.[0] === CHALLENGED);
  const id = BigInt(ev.topics[1]);
  // Keep the exact verdict, so reviewers re-run the verifier over the same window.
  const all = existsSync(VERDICTS) ? JSON.parse(readFileSync(VERDICTS, 'utf8')) : {};
  all[String(id)] = { biz, verdictHash: hash, window: a.window, hcsSequence: seq, challengeTx: r.hash, audit: a };
  writeFileSync(VERDICTS, JSON.stringify(all, null, 1) + '\n');
  console.log(`challenge ${id} on ${biz}.alih.eth: ${payers} ${r.hash} (HCS seq ${seq})`);
  return { id, hash, tx: r.hash };
}

/** A reviewer re-runs the verifier over the recorded window and signs only if the hash matches. */
export async function sign(reviewer: string, id: bigint, proven: boolean) {
  const v = JSON.parse(readFileSync(VERDICTS, 'utf8'))[String(id)];
  const { a, hash } = await run(v.biz, v.window.to);
  // The digest signed commits to what is ON CHAIN for this id, so check that, not just the local file.
  const [onBiz, , onHash] = await read(COURT, courtAbi, 'challenges', [id]);
  if (onBiz !== bizNode(v.biz)) throw new Error(`challenge ${id} is not about ${v.biz}.alih.eth`);
  if (hash !== onHash) throw new Error(`verifier gives ${hash}, the challenge on chain quotes ${onHash}`);
  if (proven !== a.evidence.length > 0) throw new Error(`refusing to sign proven=${proven}: evidence=${a.evidence.length}`);
  return signVerdict(reviewer, id, proven);
}

export async function resolve(id: bigint, proven: boolean, sigs: string[]) {
  const r = await send('AUDIT', COURT, courtAbi, 'resolve', [id, proven, sigs], 3_000_000n);
  console.log('resolved', id, proven ? 'PROVEN' : 'not proven', r.hash);
  if (TOPICS) await submit(TOPICS.decisions, 'AUDIT', { v: 1, agent: 'audit', action: 'resolved', challenge: Number(id), proven, tx: r.hash });
  return r;
}

if (import.meta.main) {
  const [cmd, ...args] = process.argv.slice(2);
  if (cmd === 'run') { const { a, hash } = await run(args[0]); console.log(JSON.stringify({ ...a, byPayer: a.byPayer, hash }, null, 1)); }
  else if (cmd === 'challenge') await challenge(args[0]);
  else if (cmd === 'sign') console.log(await sign(args[0], BigInt(args[1]), args[2] === 'true'));
  else if (cmd === 'resolve') await resolve(BigInt(args[0]), args[1] === 'true', args.slice(2));
  else console.log('usage: run <biz> | challenge <biz> | sign <REVIEWER> <id> <proven> | resolve <id> <proven> <sigs...>');
  process.exit(0);
}
