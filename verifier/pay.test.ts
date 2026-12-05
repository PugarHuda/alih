// A facilitator timeout is checked against the mirror node before anyone retries a payment.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { settledSince } from '../agents/shared/pay.ts';

test('settledSince finds only x402 settlements that debited the payer', async () => {
  const page = { transactions: [
    { transaction_id: '0.0.7162784-1796485625-287653443', consensus_timestamp: '1796485626.1', transfers: [{ account: '0.0.10388401', amount: -10000000 }, { account: '0.0.11685553', amount: 10000000 }] },
    { transaction_id: '0.0.10388401-1796485630-1', consensus_timestamp: '1796485631.2', transfers: [{ account: '0.0.10388401', amount: -5 }] }, // its own transfer, not x402
    { transaction_id: '0.0.7162784-1796485640-2', consensus_timestamp: '1796485641.3', transfers: [{ account: '0.0.10388401', amount: 7 }] }, // paid to it
  ] };
  let asked = '';
  const got = await settledSince('0.0.10388401', 1796485600, async (u) => { asked = u; return page; });
  assert.deepEqual(got, ['0.0.7162784@1796485626.1']);
  assert.match(asked, /account\.id=0\.0\.10388401&timestamp=gte:1796485600/);
});
