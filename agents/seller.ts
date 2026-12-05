// A business agent selling itself: swap its own HBAR earnings for USDC on SaucerSwap, lock the bond,
// list on AlihMarket, accept a bid (which schedules settlement on Hedera itself).
//
//   node agents/seller.ts <kopi|ramai> bond <usdc>
//   node agents/seller.ts <kopi|ramai> list <windowSeconds>
//   node agents/seller.ts <kopi|ramai> accept <bidId>
import { privateKeyToAccount } from 'viem/accounts';
import { quote, swapHbarForUsdc } from './shared/saucer.ts';
import { COURT, MARKET, courtAbi, marketAbi, bizNode, send, read, usdcBalance, approveUsdc, pk } from './shared/alih.ts';
import { submit, TOPICS } from './shared/hcs.ts';
import type { Role } from './shared/hedera.ts';

const MAX_SLIPPAGE_BPS = 100;

export async function bond(biz: string, usdc: number) {
  const role = biz.toUpperCase() as Role;
  const me = privateKeyToAccount(pk(role)).address;
  const need = BigInt(Math.round(usdc * 1e6));
  const have = await usdcBalance(me);
  if (have < need) {
    // Size the swap from a quote, with 3% headroom; the swap itself enforces the slippage floor.
    const perHbar = await quote(100_000_000n);
    const tinybar = ((need - have) * 100_000_000n * 103n) / (perHbar * 100n);
    const s = await swapHbarForUsdc(pk(role), tinybar, MAX_SLIPPAGE_BPS);
    console.log('swap', Number(tinybar) / 1e8, 'HBAR ->', Number(s.quoted) / 1e6, 'USDC (min', Number(s.min) / 1e6, ')', s.hash);
    await log(role, { action: 'swap', biz, why: 'bond', hbar: Number(tinybar) / 1e8, quotedUsdc: Number(s.quoted) / 1e6, minUsdc: Number(s.min) / 1e6, tx: s.hash });
  }
  await approveUsdc(role, COURT, need);
  const r = await send(role, COURT, courtAbi, 'bond', [bizNode(biz), need]);
  console.log('bonded', usdc, 'USDC for', `${biz}.alih.eth`, r.hash);
  await log(role, { action: 'bond', biz, usdc, tx: r.hash });
}

export async function list(biz: string, window: number) {
  const role = biz.toUpperCase() as Role;
  const id = await read(MARKET, marketAbi, 'listingCount');
  const r = await send(role, MARKET, marketAbi, 'list', [bizNode(biz), BigInt(window)]);
  console.log('listed', `${biz}.alih.eth`, 'as listing', id, r.hash);
  await log(role, { action: 'list', biz, listing: Number(id), windowSeconds: window, tx: r.hash });
}

export async function accept(biz: string, bidId: number) {
  const role = biz.toUpperCase() as Role;
  const listing = Number(await read(MARKET, marketAbi, 'activeListing', [bizNode(biz)])) - 1;
  const r = await send(role, MARKET, marketAbi, 'acceptBid', [BigInt(listing), BigInt(bidId)], 2_000_000n);
  const l = await read(MARKET, marketAbi, 'listings', [BigInt(listing)]);
  console.log('accepted bid', bidId, 'settle at', new Date(Number(l[5]) * 1000).toISOString(), 'schedule', l[6], r.hash);
  await log(role, { action: 'accept', biz, listing, bid: bidId, settleAt: Number(l[5]), schedule: l[6], tx: r.hash });
}

async function log(role: Role, d: object) {
  if (TOPICS) await submit(TOPICS.decisions, role, { v: 1, agent: role.toLowerCase(), ...d });
}

if (import.meta.main) {
  const [biz, cmd, arg] = process.argv.slice(2);
  if (cmd === 'bond') await bond(biz, Number(arg));
  else if (cmd === 'list') await list(biz, Number(arg));
  else if (cmd === 'accept') await accept(biz, Number(arg));
  else console.log('usage: <biz> bond <usdc> | list <window> | accept <bidId>');
  process.exit(0);
}
