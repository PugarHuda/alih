import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeAbiParameters, parseAbiParameters } from 'viem';
import { reviewExec, sel, opType } from './shared/blox.ts';

const REG = '0x115dfb372be2efc3326f88a3aaa201602995d224', now = 1_800_000_000;
const params = (expiresAt: number, sigBytes = 65) => encodeAbiParameters(parseAbiParameters('bytes32, address, uint256, bytes'),
  [`0x${'11'.repeat(32)}`, '0x0000000000000000000000000000000000000001', BigInt(expiresAt), `0x${'ab'.repeat(sigBytes)}`]);
const add = { target: REG, value: 0n, operationType: opType('add'), executionSelector: sel('add'), executionParams: params(now + 180 * 86400) };

test('broadcaster passes a well-formed addDisclosure', () => assert.equal(reviewExec(add, REG, now), null));
test('broadcaster refuses anything that should wait for the time lock or is malformed', () => {
  assert.match(reviewExec({ ...add, executionSelector: sel('remove'), operationType: opType('remove') }, REG, now)!, /only addDisclosure/);
  assert.match(reviewExec({ ...add, executionSelector: sel('payTo') }, REG, now)!, /only addDisclosure/);
  assert.match(reviewExec({ ...add, target: '0x0000000000000000000000000000000000000002' }, REG, now)!, /target/);
  assert.match(reviewExec({ ...add, value: 1n }, REG, now)!, /value/);
  assert.match(reviewExec({ ...add, executionParams: params(now - 1) }, REG, now)!, /expiry/);
  assert.match(reviewExec({ ...add, executionParams: params(now + 400 * 86400) }, REG, now)!, /expiry/);
  assert.match(reviewExec({ ...add, executionParams: params(now + 86400, 64) }, REG, now)!, /65 bytes/);
  assert.match(reviewExec({ ...add, executionParams: '0x1234' }, REG, now)!, /decode/);
});

import { aiReview } from './shared/ai-review.ts';
test('the AI reviewer can only veto, and silence or nonsense leaves the rules in charge', async () => {
  assert.deepEqual(await aiReview({}, async () => 'Sure: {"veto": true, "reason": "redirects revenue"}'), { veto: true, reason: 'redirects revenue', by: 'llm' });
  assert.equal((await aiReview({}, async () => '{"veto": false, "reason": "routine"}'))!.veto, false);
  assert.equal(await aiReview({}, async () => 'I think it is fine'), null);
  assert.equal(await aiReview({}, async () => '{"veto": "maybe"}'), null);
  assert.equal(await aiReview({}, async () => { throw new Error('rate limited'); }), null);
});
