// Record a mirror-node fixture for an audit, so the test replays it with no network.
//   node verifier/record.ts <name> <business> <from> <to> [disclosed,...]
import { writeFileSync } from 'node:fs';
import { audit, mirror, hashOf } from './pnl.ts';

const [name, business, from, to, disclosed = ''] = process.argv.slice(2);
const record: Record<string, any> = {};
const get = mirror(undefined, record);
const opts = { business, from, to, disclosed: disclosed ? disclosed.split(',') : [] };
const result = await audit(get, opts);
// Also record what the tests ask with the hidden wallets disclosed: the ENSIP-28 effect.
for (const e of result.evidence) await audit(get, { ...opts, disclosed: [...opts.disclosed, e.payer] });
writeFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), JSON.stringify({ opts, hash: hashOf(result), responses: record }, null, 1) + '\n');
console.log(JSON.stringify({ gross: result.gross, claimed: result.claimed, audited: result.audited, evidence: result.evidence.map((e) => [e.type, e.payer]), hash: hashOf(result) }));
