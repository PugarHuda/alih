# Video: shot list and narration

Target 3:30–3:50. Your own voice (no TTS), not sped up, at least 720p, screen-recorded (not a phone).
Record the screens silently first, then the narration, then cut.

**Recording:** open the owner link to `/record` (it carries `#t=<RECORD_TOKEN>` from `.env.local`) in Safari on a phone, or `localhost:4021/record` on this machine. Each take is sent as soon as it stops: from the phone into the project's private Blob store (`node scripts/pull-narration.ts` copies them here), from localhost straight into `docs/video/narration/`.

**How it is assembled (Remotion, `video/`):** record each numbered paragraph of the narration below as its own file, `docs/video/narration/01.m4a` … `10.m4a` (mp3 or wav also work). Then `cd video && node prep.ts && npm run render`. `prep.ts` fits each scene's screen recording to the length of its voice track (trimmed, or the last frame held; never sped up) and times captions from the script; the render lands in `docs/video/alih-demo.mp4`. Without a track, the length is estimated, so `npx remotion studio src/index.ts` previews the cut before recording.

**Silent clips already recorded** (1920×934, from Chrome, in `docs/video/`, not in git): `01-02-hero`, `04-businesses`, `05a-hcs-decisions`, `05b-vault-schedule`, `06-08-timeline`, `07a-refused`, `07b-before-release`, `09a-earnout`, `09b-bazaar` (the bazaar's own listing, filtered to alih), `verify-in-browser` (shot 3). Only 7c (live approve) and the narration are left.

**Scene 7c** shows the owner's approve of ramai's request #4 after the lock, on Etherscan and on the dashboard (`7c-a`, `7c-b`); the approve itself was signed in Rabby on Sun 6 Dec 20:58 WIB. Explorer clips were re-recorded with the cookie dialogs hidden from view (none accepted). The final cut is `docs/video/alih-demo.mp4` (3:46, Remotion: captions, chapter labels, zoom-and-box callouts from `video/src/highlights.ts`).

## Shots

| # | Time | Screen | What has to be visible |
|---|---|---|---|
| 1 | 0:00–0:15 | https://alih-sooty.vercel.app (top) | "ramai claimed 3 HBAR … 0.3 HBAR came from real buyers", both bars |
| 2 | 0:15–0:35 | same page, slowly scroll the hero note | the two wallet ids and "created by ramai itself" |
| 3 | 0:35–1:00 | https://alih-sooty.vercel.app/verify, click run (`verify-in-browser.mp4`) | the verifier runs in the browser against the mirror node: "Same hash as the one signed by two of three reviewers" |
| 4 | 1:00–1:20 | dashboard table "The businesses, read from ENS now" | kopi controlled by beli's Bloxchain account and paid to `0.0.10388401` (three sales later), ramai pruned with a disclosed account |
| 5 | 1:20–1:50 | HashScan: HCS decisions topic [0.0.11744645](https://hashscan.io/testnet/topic/0.0.11744645), then the vault schedule `0.0.11744939` | beli's valuation, swap, bid; the over-cap bid refused, then the human's ScheduleSign |
| 6 | 1:50–2:20 | dashboard timeline steps 2–3, click "verdict" (HashScan resolve tx) | challenge, 2-of-3 signatures, bond slashed, buyer refunded, schedule deleted |
| 7a | 2:20–2:35 | dashboard "What the chain refused" | NoPermission, NotController, EACUnauthorizedAccountRoles |
| 7b | 2:35–2:45 | click BeforeReleaseTime (Etherscan) | the owner's early approve, reverted |
| 7c | end of scene 7 | Etherscan approve tx, then the dashboard's "Approved by the owner, after the lock" | the owner's approve after the lock succeeded (request #4 COMPLETED) |
| 8 | 3:05–3:25 | dashboard timeline steps 4–5, "transfer on Sepolia" | settled by the network (HIP-1215), name moved to beli, next payment to beli |
| 9a | 3:25–3:35 | dashboard "Paid for revenue that keeps coming" | 1.5 USDC at settle, 0.5 held back, 0 outside revenue, holdback back to the buyer |
| 9b | 3:35–3:40 | https://api.testnet.blocky402.com/discovery/resources (search "alih") | `/kopi/v1/brief` and `/audit/v1/pnl` listed for any agent |
| 10 | 3:40–3:46 | the ENS app: search kopi.live.alih.eth, open it | avatar and the live audited revenue, answered over CCIP-read (`10-ens-live`) |

## Narration (≈510 words)

1. This agent business says it earned three HBAR. alih says three tenths. The rest came from two wallets its own agent created, and that just cost it its bond.

2. Agents now sell services to each other over x402 and get paid on chain. Revenue is how you'd price such a business, and it's the easiest number to fake: an agent can pay itself from wallets it made. Even the new income-statement standard says it can't tell an owner's second wallet from a customer.

3. Don't take our word for it. This page downloads the verifier itself and reads Hedera's mirror node straight from your browser. It lands on the same hash the reviewers signed. Here's kopi.alih.eth: it sells an HBAR risk brief for a tenth of an HBAR over x402, reads its payment address from its ENS name on every call, and buys two of its inputs from other teams' agents. Both sides land in an HCS ledger.

4. The business is its ENS name on ENSv2: where it gets paid, its ERC-8004 identity on Hedera, its endpoint, and every account it admits it runs, each with a signed consent under ENSIP-28. Payments from those accounts don't count as revenue.

5. ramai lists itself for sale, with a USDC bond bought on SaucerSwap. The buyer agent, beli, prices it on audited revenue only, swaps, and bids. Its policy refuses a bid over its cap, so that bid becomes a scheduled transaction its human has to co-sign.

6. The auditor walks the mirror node: who created each paying account, and who funded it. Two wallets lead back to ramai. Two of three reviewers re-run the verifier and sign. The bond goes to the auditor, the buyer is refunded, and the sale Hedera had scheduled is deleted. ramai's name is pruned.

7. Couldn't ramai just delete those accounts from its name first? Its name is controlled by a Bloxchain account. The agent can add disclosures, never remove one. It tried: NoPermission. It tried the registry and the resolver directly: refused. Even the human owner tried a day early: BeforeReleaseTime. Now the lock is over, and the owner approves it.

8. kopi passed its audit and sold clean. Hedera settled the sale on schedule with no keeper, the reviewers moved the name to the buyer's Bloxchain account, and the very next payment went to the buyer, with no client code changed.

9. A second market pays for revenue that keeps coming: a quarter of the price waits out an earn-out. kopi was resold; its only sales after that were our own agent's, so the holdback went back to the buyer. Anyone can use the auditor: it's in the x402 bazaar at five hundredths of an HBAR per audit, for any Hedera account or any ENS-named agent. And this morning another team's agent paid kopi a tenth of an HBAR for its brief: the first revenue we didn't pay ourselves, and the books keep it apart.

10. alih: auditable agent revenue, with a bond on the line, so agent businesses can change hands.
