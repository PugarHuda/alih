// Every explorer link and Hedera tx id in the README is checked against the chains: each tx exists
// and ended the way the README says (rejections reverted, everything else succeeded), each contract
// has code, each account and topic exists. Needs network; OFFLINE=1 skips it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createPublicClient, http, type Hex } from 'viem';
import { sepolia } from 'viem/chains';

const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
const sep = JSON.parse(readFileSync(new URL('../deployments/sepolia.json', import.meta.url), 'utf8'));
const MIRROR = 'https://testnet.mirrornode.hedera.com/api/v1';
const pub = createPublicClient({ chain: sepolia, transport: http(process.env.SEPOLIA_RPC ?? 'https://ethereum-sepolia-rpc.publicnode.com') });
const rejected = new Set<string>((sep.evidence?.rejected ?? []).map((r: any) => r.tx.toLowerCase()));
const all = (re: RegExp) => [...new Set([...readme.matchAll(re)].map((m) => m[1]))];
const mirror = async (path: string) => {
  const r = await fetch(MIRROR + path);
  assert.equal(r.status, 200, `mirror ${path} -> ${r.status}`);
  return r.json();
};
const opts = { skip: process.env.OFFLINE ? 'OFFLINE' : false, timeout: 120_000 };

test('Sepolia txs in the README ended as the README says', opts, async () => {
  const txs = all(/sepolia\.etherscan\.io\/tx\/(0x[0-9a-fA-F]{64})/g);
  assert.ok(txs.length >= 10);
  for (const h of txs) {
    const rx = await pub.getTransactionReceipt({ hash: h as Hex });
    assert.equal(rx.status, rejected.has(h.toLowerCase()) ? 'reverted' : 'success', h);
  }
});

test('Sepolia addresses in the README are deployed contracts', opts, async () => {
  for (const a of all(/sepolia\.etherscan\.io\/address\/(0x[0-9a-fA-F]{40})/g)) {
    const code = await pub.getCode({ address: a as Hex });
    assert.ok(code && code !== '0x', `no code at ${a}`);
  }
});

test('Hedera txs, contracts, accounts and topics in the README exist', opts, async () => {
  for (const h of all(/hashscan\.io\/testnet\/transaction\/(0x[0-9a-fA-F]{64})/g))
    assert.equal((await mirror(`/contracts/results/${h}`)).result, 'SUCCESS', h);
  // Hedera tx ids, linked (0.0.x-s-n) or quoted (0.0.x@s.n).
  const ids = [...all(/transaction\/(0\.0\.\d+-\d+-\d+)/g), ...all(/(0\.0\.\d+@\d+\.\d+)/g).map((i) => i.replace(/@(\d+)\.(\d+)$/, '-$1-$2'))];
  for (const id of new Set(ids)) assert.equal((await mirror(`/transactions/${id}`)).transactions[0].result, 'SUCCESS', id);
  for (const c of all(/hashscan\.io\/testnet\/contract\/(0x[0-9a-fA-F]{40})/g)) assert.ok((await mirror(`/contracts/${c}`)).bytecode?.length > 2, c);
  for (const a of all(/hashscan\.io\/testnet\/account\/(0\.0\.\d+)/g)) assert.equal((await mirror(`/accounts/${a}`)).account, a);
  for (const t of all(/hashscan\.io\/testnet\/topic\/(0\.0\.\d+)/g)) assert.equal((await mirror(`/topics/${t}`)).topic_id, t);
});
