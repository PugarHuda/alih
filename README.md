# alih

**Auditable agent revenue, with a bond on the line, so agent businesses can change hands.**

An AI agent business on Hedera can claim any revenue it likes: it can pay itself from wallets it created. alih audits the claim from public chain data before anyone buys the business. The business *is* its ENS name: who controls it, where it gets paid, and which wallets it admits it runs. A clean sale moves the name to the buyer. A proven overclaim slashes the seller's bond and prunes the name.

Live: **https://alih-sooty.vercel.app** (dashboard in a browser; JSON for agents) · UCP profile: [`/.well-known/ucp`](https://alih-sooty.vercel.app/.well-known/ucp) · Listed in the [Blocky402 bazaar](https://api.testnet.blocky402.com/discovery/resources)

## The headline result

`ramai.alih.eth` received **30 x402 payments: 3 HBAR claimed. 0.3 HBAR audited.** 27 payments came from two wallets ramai created itself: H1 by an explicit `CryptoCreate`, and H2 auto-created when H1 sent HBAR to a fresh EVM alias. The verifier found both from the creation records on the mirror node alone. The audit is replayed byte for byte from a recorded fixture in `verifier/pnl.test.ts` (verdict hash `0x6066ab8c…b2e9`), and `verifier/readme.test.ts` checks these numbers against that replay.

## Cast

| Name | Role | Hedera | ERC-8004 |
|---|---|---|---|
| `kopi.alih.eth` | honest business: sells an HBAR/USD risk brief over x402 | [0.0.11685541](https://hashscan.io/testnet/account/0.0.11685541) | 338 |
| `ramai.alih.eth` | dishonest business: washes revenue through hidden wallets | [0.0.10388560](https://hashscan.io/testnet/account/0.0.10388560) | 339 |
| `audit.alih.eth` | auditor: runs the verifier, challenges, posts reputation, sells audits over x402 | [0.0.11685553](https://hashscan.io/testnet/account/0.0.11685553) | 340 |
| `beli.alih.eth` | buyer: prices businesses on audited revenue only | [0.0.10388401](https://hashscan.io/testnet/account/0.0.10388401) | 341 |

## How it works

```
             Hedera testnet (money + proof)                       Sepolia ENSv2 (identity + control)
 ┌──────────────────────────────────────────────┐        ┌────────────────────────────────────────────┐
 │ x402 (Blocky402) ── payTo read from ENS ─────┼───────▶│ <biz>.alih.eth  (UserRegistry under         │
 │ HCS ledger + decision topics                 │        │  alih.eth, token held by AlihRegistry)      │
 │ verifier (mirror node): E1 creator chain,    │        │  ENSIP-31 payment-preference                │
 │   E2 funding share  ──▶ audited revenue      │        │  ENSIP-28 accounts[296] + signed consent    │
 │ AlihCourt: USDC bond, challenge, 2-of-3      │        │  ENSIP-25 ↔ ERC-8004 (Hedera)               │
 │ AlihMarket: list, escrow bid, HIP-1215       │ quorum │  ENSIP-26 endpoint, edited by the agent     │
 │   scheduled settle (no keeper)               ├───────▶│  key itself (EAC on its own resolver)       │
 │ beli: Agent Kit tools + policy, SaucerSwap   │ 2-of-3 │ controller = Bloxchain BasicAccount:        │
 │   swap, 2-of-2 vault for big bids            │        │  agent adds disclosures, removal needs the  │
 │ ERC-8004 identity + audit feedback           │        │  human owner after a 1-day time lock        │
 └──────────────────────────────────────────────┘        └────────────────────────────────────────────┘
```

1. A business sells over x402. The client resolves `payment-preference` from ENS **on every call**, so payments follow the name.
2. The business lists itself on `AlihMarket` and must hold a USDC bond in `AlihCourt`, bought with a SaucerSwap swap.
3. `audit` recomputes revenue from the mirror node. Payments from an account the business created (E1, any number of hops) or mostly funded (E2) are not revenue unless the business disclosed that account in ENSIP-28. Unresolvable payers fail closed.
4. A proven overclaim slashes the bond to the auditor, refunds the buyer, and deletes the scheduled settlement. Otherwise `settle()` runs by itself through HIP-1215 when the window closes.
5. The same 2-of-3 reviewer quorum carries the Hedera outcome to Sepolia: `transferController` (the buyer's Bloxchain account, the buyer's agent and payTo, the seller's disclosures cleared) or `prune`.

**Don't trust us: [re-run a verdict in your browser](https://alih-sooty.vercel.app/verify).** The page loads the verifier's own source (`verifier/pnl.ts` with its types stripped; a test checks the two hash identically) and reads the Hedera mirror node straight from your browser. It reproduces the hash two reviewers signed for ramai's slashing, and for kopi's earn-out.

## Proof, per prize

### Hedera: Most Profitable Agent / Smartest DeFi Agent

In the Agentic Markets workshop on ERC-8004, Hedera's Jake Hall called the Validation Registry "a bit like the reputation for the reputation", because reputation alone is easy to fake. alih fills it with audit verdicts that anyone can recompute from the mirror node, and puts a bond behind them.

| Requirement | Evidence |
|---|---|
| Agent with its own Hedera account that earns and spends | Each agent has its own ECDSA account (table above). `kopi` earns x402 fees; `beli` and `audit` pay x402 and swap. |
| Payment for work done; pays for its own input | x402 settlements by the Blocky402 fee payer `0.0.7162784`, for example `0.0.7162784@1796475694.966878701`. The brief's volatility input is bought from another team's agent, `oracle7.lien.eth` (0.01 HBAR over x402, at most once per 10 minutes): [`0.0.7162784@1796478160.484097048`](https://hashscan.io/testnet/transaction/0.0.7162784-1796478160-484097048), logged as a cost on the HCS ledger. A second input, Spread's SaucerSwap-vs-Uniswap divergence for ETH and BTC, is bought the same way from a third team: [`0.0.7162784@1796485021.683297033`](https://hashscan.io/testnet/transaction/0.0.7162784-1796485021-683297033) |
| Revenue and cost ledger on HashScan | HCS ledger [0.0.11744644](https://hashscan.io/testnet/topic/0.0.11744644) (written by the business that earned, from Vercel too) and decisions [0.0.11744645](https://hashscan.io/testnet/topic/0.0.11744645) |
| Agent decides and executes DeFi actions | `beli`: values a business at audited revenue × 3 × SaucerSwap TWAP, swaps HBAR→USDC (own `exactInput`, min-out from the pool TWAP, not the plugin's `amountOutMinimum: 0`), escrows a bid. `kopi`/`ramai`: swap to post a bond. `audit`: swaps for the challenge deposit |
| Guardrails | `AlihBuyerPolicy` (Agent Kit `AbstractPolicy`): bid ≤ 10 USDC, swap ≤ 10 HBAR at ≤ 100 bps, x402 payTo must equal the live ENS record, no bid on a listing whose seller does not hold the name now, and a listing lock: `beli` passes on any listing whose seller dropped a disclosure or moved its payTo on ENS after listing (registry events since the listing, the name's creation and hand-over excluded). Over the cap: the agent can only propose a native `ScheduleCreate` from a 2-of-2 vault ([0.0.11744896](https://hashscan.io/testnet/account/0.0.11744896)); the human's `ScheduleSign` executed schedule `0.0.11744939` |
| HCS audit trail | `HcsAuditTrailHook` on every tool call, plus refusals logged as decisions |
| Markets | Sale of `kopi`: listing 1 settled by the network ([settle](https://hashscan.io/testnet/transaction/0x46cdc450dd1f4515afcb7357867b00e2231b2b11bf0fbfe172a82b21d9030d00)) for 1.086733 USDC. `ramai`: challenge 0 PROVEN ([resolve](https://hashscan.io/testnet/transaction/0x8470db3a6f264fefa398b83cd2d74ccad843c46d68573bf5351d5972e43d56f9)) |
| Earn-out (AlihMarket2) | [AlihMarket2 0.0.11747148](https://hashscan.io/testnet/contract/0.0.11747148) with [AlihCourt2 0.0.11747146](https://hashscan.io/testnet/contract/0.0.11747146): the bond must cover 10% of the price, 25% of the price is held back, and two reviewers sign the outside revenue the verifier finds over the earn-out. kopi resold for 2 USDC with a claim of 1 HBAR in 5 minutes: settled by the network ([schedule 0.0.11747158](https://hashscan.io/testnet/schedule/0.0.11747158)), two sales during the earn-out were our own agent's and counted 0, so the 0.5 USDC holdback went back to the buyer ([resolve](https://hashscan.io/testnet/transaction/0x51077261fa1971fcaca495aea21ec911f09f1a19bc6d06732a7809238888591d)). With the earn-out closed, `bridge transfer2` moved kopi.alih.eth to the buyer's Bloxchain account ([transfer](https://sepolia.etherscan.io/tx/0xbffeb978af63764aa28d99d693f6a234cc691fe839a9897429926981cc7c43f8)) and the next payment went to the buyer ([`0.0.7162784@1796485625.287653443`](https://hashscan.io/testnet/transaction/0.0.7162784-1796485625-287653443)). Round two, with the buyer **agent** deciding: audit listed kopi, and `beli bid kopi --v2` valued it on audited revenue (half the multiple: one customer), bought an LLM second opinion from Rhizo, passed its listing lock and Agent Kit policy, and bid 0.131 USDC; settled by the network, 0 outside revenue in the earn-out, holdback back to beli ([resolve](https://hashscan.io/testnet/transaction/0x8552ae3c17e356b60f35e8434acfb1bea9bc0f6622cbb66cda02f375cef76a61)), name moved to beli ([transfer](https://sepolia.etherscan.io/tx/0x213cb1a74631f3e3dfa4b48b0a49580086d47da5f6c3251a846fb5583775a53d)), next payment to beli ([`0.0.7162784@1796487812.896173527`](https://hashscan.io/testnet/transaction/0.0.7162784-1796487812-896173527)). Two failed deployments taught us one HIP-1215 `scheduleCall` per transaction, and that a scheduled call sees its block's start time (`deployments/hedera-testnet.json` `v2.attempts`) |
| Extras | A2A: an agent card at [`/.well-known/agent-card.json`](https://alih-sooty.vercel.app/.well-known/agent-card.json) and the same audit as a paid JSON-RPC `message/send` at `/a2a` (paid call `0.0.7162784@1796527244.282880986`; a request that names no account is refused before the paywall), registered in the HOL Registry Broker as `uaid:aid:6dT6Vssxxrg2VE6SJQcL2m59r78oopFw4TBUpkbmpS3WA5HBVkZjy8CErq8kG9Gxko` so agent directories find it; UCP profile + Blocky402 bazaar (the brief, and `GET /audit/v1/pnl?account=0.0.N` at 0.05 HBAR: any team can audit any Hedera account, or an ENS-named agent with its ENSIP-28 disclosures); ERC-8004 identities 338–341 and audit feedback ([kopi 10000 bps](https://hashscan.io/testnet/transaction/0x6b0f725b34a653237c030420ff50de3de2217bab3d5668edd9afeec9135c863e), [ramai 1000 bps](https://hashscan.io/testnet/transaction/0x1272c05958723ed4f583698156a580a7b8c082de712d224b2c5c7603a4ee5934)), and the same verdicts in the ERC-8004 Validation Registry (`0.0.7919999`): each business requested validation and audit.alih.eth answered with the audited share and the verdict hash (kopi [100](https://hashscan.io/testnet/transaction/0x3734394bb88b1b4f7ebd20118caebef84a52068fa158082a77e3f616ece24c17), ramai [10](https://hashscan.io/testnet/transaction/0xfb3a1deaf70152f2df98d039de617855075fe07c7a13c23dc38a6c5aa1b90f92)); multi-agent |

Contracts: AlihCourt [`0x4FF4…AB66`](https://hashscan.io/testnet/contract/0x4FF4E440F9e7c8C3E5ec2A5c9816c2C7b8bdAB66), AlihMarket [`0x1075…dD93`](https://hashscan.io/testnet/contract/0x1075f947BAeEd281E3918A65c6Ca6C9bb1B6dD93).

### ENS: Best Integration of AI Agents with ENSv2

| Sponsor idea | How alih uses it |
|---|---|
| Profile records | `kopi.live.alih.eth` resolves `alias` ("kopi: sells an HBAR/USD risk brief over x402"), `avatar` (works with `getEnsAvatar`), `description`, `alih.result` (`matches`; ramai: `short`) and `addr`, which follows `kopi.alih.eth` (beli's agent since the sale) |
| Live records over CCIP-read | `live.alih.eth` resolves through [`AlihLiveResolver`](https://sepolia.etherscan.io/address/0x6bb14186cfa519e28b2e0d3d3f6b560a8572154c) (ERC-3668, ENSIP-10 wildcard): any ENS client asking `kopi.live.alih.eth` for `alih.audited`, `alih.claimed`, `alih.share`, `alih.verdict` or `alih.payee` gets the audit of kopi.alih.eth's payee over the last seven days, computed from the Hedera mirror node when asked and signed by the attestation key that signs verdicts; the resolver checks that signature on chain. Nothing is written to L1. The owner registered `live.alih.eth` from Rabby ([tx](https://sepolia.etherscan.io/tx/0x0a2df94ec3afe5964da202cecbb48c612263224dff7c8b6a1400456a698a533d)) |
| Primary names | The agents' own keys set their default reverse names (ENSIP-19) on Sepolia, so forward and reverse agree and wallets show the name: `0x0174…62EE` is [audit.alih.eth](https://sepolia.etherscan.io/tx/0xe93b41efb625492d8ece591aae5f81083da2f6ee94ad6721f8787a157de3955d), `0xBF09…4072` is [beli.alih.eth](https://sepolia.etherscan.io/tx/0xba176897bcaaa9bd92d5010df9f44b7079be846c5078adbbd7af273c1024ae0e) (it also runs kopi since the sale; ramai is pruned and gets none) |
| Directory, read live | [`/names`](https://alih-sooty.vercel.app/names) lists every `*.alih.eth` name with its controller, ENSIP-31 payee, ENSIP-28 accounts, ENSIP-26 endpoint and an ENSIP-25 check both ways: the name carries `agent-registration[registry][id]`, and the ERC-8004 registration on Hedera names it back (all four verified) |
| Audit any agent by its name | [`/verify`](https://alih-sooty.vercel.app/verify) takes an ENS name: `GET /ens/<name>` reads its ENSIP-31 payee and ENSIP-28 accounts through UniversalResolverV2, and the verifier then runs in the reader's browser with those accounts disclosed. `kopi.alih.eth` resolves to `0.0.10388401` and audits in about eight seconds |
| ENS improves the product, not cosmetic | The ENSIP-28 list **changes the numbers**: list H1 on ramai's name and H1's payments leave claimed revenue instead of being an overclaim a challenge can prove (test `ENSIP-28 disclosure moves money from claimed to excluded`). Payments follow `payment-preference`: after the sale, the next x402 payment to `kopi` went to the buyer with no code change ([transfer](https://sepolia.etherscan.io/tx/0xc1e241bf6ddbf54fa9afbd995b418b17a012de237350a8e568b3ee4be4e12b75)) |
| Fleet as a subtree | `alih.eth` ([register](https://sepolia.etherscan.io/tx/0x3634510d72a35029e7ebbeccce50088c87baf852125dae9b4ab1dc492b53a36e)) with its own UserRegistry [`0x3E5C…7b15`](https://sepolia.etherscan.io/address/0x3E5C1Cc4Fd1338f8d79DF357cB6c10cFaf2C7b15); subnames spawned and pruned by [`AlihRegistry`](https://sepolia.etherscan.io/address/0x115dfb372be2efc3326f88a3aaa201602995d224) ([prune ramai](https://sepolia.etherscan.io/tx/0xfab37cf5f62e11541601102b96afe8fdc2cd2f53412fe43d0374ba1e518ef052)). `alih.eth` itself belongs to the human owner |
| EAC: delegate specific records to the agent | Each business has its own PermissionedResolver. The agent key may set only `agent-endpoint[mcp]`, `agent-endpoint[web]` and `agent-context`. It moved its own endpoint to Vercel ([kopi](https://sepolia.etherscan.io/tx/0xc7c586acc669e303ffec2036769e03638e18043a831776c4b88ccfd300e9ba40)); writing `accounts[296]` reverts `EACUnauthorizedAccountRoles` ([tx](https://sepolia.etherscan.io/tx/0x5d9dd505dcc2ecb00478c3ef87879aabc36a31a202b8c9ea260d311ba19d5b0b)) |
| Accounts with signed consent (ENSIP-28) | `accounts[296]` + `accounts[296][0x…]` = `abi.encode(expiresAt, sig)`, EIP-712 consent checked on chain ([kopi](https://sepolia.etherscan.io/tx/0x1f42bac2f38020f36f5d849c9815f5c453436ed815252149641ec2a718058c3f), [ramai](https://sepolia.etherscan.io/tx/0x1253e5227dbaec1f6f222ee45bf83a7df6e76da62f1e66d26bc2164a8a2b346c)) |
| Link an onchain registry (ENSIP-25) | `agent-registration[<ERC-7930 of the Hedera ERC-8004 registry>][<agentId>]`, and each ERC-8004 registration names its `<biz>.alih.eth` |
| Payment preferences (ENSIP-31) | `payment-preference` = ERC-7930 address on Hedera (chain 296), read by the x402 server and client on every call |
| Verdicts attached to the name | Each verdict is an [EAS attestation](https://sepolia.easscan.org/attestation/view/0xd57f40cd1463843b05ab21b42704a0cc13367dd5b018c15083f0ff3731858476) on Sepolia from audit.alih.eth's key, addressed to the business's controller and carrying its ENS node, window, claimed and audited tinybar and the signed verdict hash (`scripts/eas-attest.ts`). The registry itself has no generic text setter on purpose: a business's records are set once at spawn, and the agent may edit only its endpoint and context |
| No hard-coded values | `agents/shared/ens.ts` reads via UniversalResolverV2 and refuses any resolver other than the one AlihRegistry deployed for that name |

### ParticleCS: Best Governed Agentic App with Bloxchain

| Requirement | Evidence |
|---|---|
| Latest packages, official addresses | `@bloxchain/sdk` 2.0.2 + `@bloxchain/contracts` 2.0.0 (pinned), BasicFactory `0xd0b7…8da8` from catalog `createx-v1.1.0` |
| Governed accounts | `audit` [`0x11e2…9bcB`](https://sepolia.etherscan.io/address/0x11e2041c121C17C8dA15e67E0DF9e38a4B5E9bcB) (minted for the first AlihMarket2 buyer), `kopi` [`0xee5E…174B`](https://sepolia.etherscan.io/address/0xee5EAb180966386C90E93dbA560229711D80174B), `ramai` [`0xf0fc…1A0c`](https://sepolia.etherscan.io/address/0xf0fc1b5bE2396Ea225E5cf3063657F42E0D01A0c), `beli` [`0x6297…4722`](https://sepolia.etherscan.io/address/0x6297709bD532D48b44038685edF37b837b5B4722). Owner = the human (Rabby), who minted and signed both config batches from `agents/owner.ts`; broadcaster = ops; OPERATOR = the agent key |
| Allowed | The OPERATOR adds a disclosure at once (meta-tx, [tx](https://sepolia.etherscan.io/tx/0x1253e5227dbaec1f6f222ee45bf83a7df6e76da62f1e66d26bc2164a8a2b346c)); it may *request* a removal ([request #4](https://sepolia.etherscan.io/tx/0xec8aceed58608fbef45d4b429d451ee057f0bf40b70023c532c1d381556a655a)); once the 24 h lock ended, the human owner approved it from Rabby and the account ran the removal ([approve](https://sepolia.etherscan.io/tx/0x7bf9ff5dcc834c1f32ce1f31cb247ccd89a9255b46fcaba80c89be29ae3c0380), request status COMPLETED) |
| Rejected | The agent approves its own removal: `NoPermission` ([tx](https://sepolia.etherscan.io/tx/0xe2e44615bc229e365977b1d90af012a4ebccb1d32beb3bdda58c05a71853c1a6)). The agent calls AlihRegistry directly: `NotController` ([tx](https://sepolia.etherscan.io/tx/0x9502bc54fbe9dbf0c039f9331268b8206684fe6add45b888cb626228a7cff220)). The human owner approves a day early, from Rabby: `BeforeReleaseTime` ([tx](https://sepolia.etherscan.io/tx/0xdb314f6a1b816e7b626bbf506387d61d2f6e968912a5484d3b85d63b97fe3ade)) |
| Cancelled | A stolen agent key's best move, tried for real: beli's agent key asked to point kopi.alih.eth's payments at `0x…dEaD` ([request](https://sepolia.etherscan.io/tx/0xcf4453ba82fdc397d29e7c442e868f9a3af4efd8884971f049912b14f0b6396d)). It could only request, behind the one-day lock; the human owner cancelled it from Rabby ([cancel](https://sepolia.etherscan.io/tx/0x294c3fe028f2673099bfc22367f6522bfc17f44db95a45631bcbc5e4756620d3), request status CANCELLED) |
| Treasury with limits | beli's account governs [`AlihTreasury`](https://sepolia.etherscan.io/address/0xa27b5868435f3046b78bca0bf420646d08456e52) (test USDC). The owner signed two batches in Rabby ([guard](https://sepolia.etherscan.io/tx/0xd3f5f5c44e7eea13c077a8aa6b4b3f4e9b888710f3d7ab258a1f53d781034d0d), [role](https://sepolia.etherscan.io/tx/0x8d6ba6636077a5328ae849458a721b23a9e2c6617e52b3c630e345ceea997a73)): beli's agent may sign `pay`, the broadcaster submits. The treasury itself caps each payment at 2 USDC and pays only an allowlisted payee (audit.alih.eth's agent); no role lets the agent change either. [Paid 1 USDC](https://sepolia.etherscan.io/tx/0x078a130d1bd603d7dda66bd79f9fc7ceeb26d39fc05109891126b0f6503fa1c9); a 5 USDC payment was refused by the broadcaster's review, and the treasury reverts `over the cap` / `payee not allowed` even when that review is skipped (`scripts/treasury-pay.ts 5 --force`) |
| Separate recovery | The accounts were minted with `recovery = owner`. The owner then signed, in Rabby, a meta-tx that moved recovery to a separate wallet on the two accounts that control live names: [audit](https://sepolia.etherscan.io/tx/0x2411814338b4e602770b35e88571f28edc063fcf13ef9f84e95fcb048c62509e) and [beli](https://sepolia.etherscan.io/tx/0xcbd061635161550a83c7fb94f06ada9b50dcd6fe0847cfa32b6e4c495098b643) (`getRecovery()` now `0x62a1…f2cB`). If the owner's key is lost, that wallet can start an ownership transfer |
| Broadcaster reviews first | The ops broadcaster decodes every meta-tx an agent hands it and refuses anything but `addDisclosure` on AlihRegistry with a consent that expires within a year (`reviewExec` in `agents/shared/blox.ts`, tested in `agents/blox-review.test.ts`). A removal or payTo change offered on the direct path is refused off chain, for free, before the guard would refuse it on chain. A second, AI reviewer (an LLM bought over x402, `agents/shared/ai-review.ts`) reads a plain summary and may veto, never approve; if it is down, the rules stand |
| Why it matters here | Removing a disclosure *raises* audited revenue, so the agent alone must never do it. Adding one only lowers it, so the agent may. The owner deliberately has no `SIGN_META_APPROVE`: that path skips the release time |
| Feedback | [`FEEDBACK-bloxchain.md`](FEEDBACK-bloxchain.md); the Bloxchain Builder Feedback form was completed on 6 Dec 2026 |

## Run it

Without any keys: `pnpm install && npm test`; [/verify](https://alih-sooty.vercel.app/verify) runs the verifier in your browser for any Hedera account or ENS name; `curl "https://alih-sooty.vercel.app/audit/try?biz=ramai"` runs the paid audit for free on our own businesses; `curl https://alih-sooty.vercel.app/ens/kopi.alih.eth` reads a business from ENS; and `kopi.live.alih.eth` opens in the [ENS app](https://sepolia.app.ens.domains/kopi.live.alih.eth).

```bash
pnpm install
npm test                                   # 25 TS tests (verifier fixtures, README numbers, links checked on chain; OFFLINE=1 skips those) + 26 Foundry tests, Sepolia fork included
# The agents below sign with our testnet keys (.env.ops, .env.agents), which are not in the repo; without them they stop at start-up.
node agents/service.ts                     # x402 businesses on :4021 (also deployed: server.ts on Vercel)
node agents/audit.ts run ramai             # audited P&L from the mirror node
node agents/beli.ts value kopi             # audited valuation; `bid kopi` goes through the Agent Kit policy
node agents/bridge.ts transfer kopi        # Hedera Settled -> ENS controller (2-of-3)
node agents/owner.ts                       # the human's console (Rabby) on 127.0.0.1:4023
node scripts/blox-fork-check.ts            # full Bloxchain rehearsal on an anvil fork
node scripts/earnout-demo.ts               # AlihMarket2: price-share bond, holdback, earn-out verdict (resumable)
node scripts/eas-attest.ts                 # attest every verdict on Sepolia EAS
curl "https://alih-sooty.vercel.app/audit/try?biz=ramai"   # the paid audit, free for our own businesses
open https://alih-sooty.vercel.app/verify  # re-run a signed verdict in your browser (scripts/build-browser-verifier.ts)
```

Keys live in `.env.hedera`, `.env.ops` and `.env.ramai-hidden` (owner-only file mode, never committed). Deployments: `deployments/hedera-testnet.json`, `deployments/sepolia.json`.

## Business model, traction, next

**Who pays.** A buyer pays per audit (`/audit/v1/pnl`, 0.05 HBAR over x402, open to any agent in the Blocky402 bazaar). A seller that overclaims pays its bond to the auditor (ramai's went to `audit.alih.eth`). Not built yet: a fee on settled sales.

**Traction so far (6 Dec, testnet).**
- **Customers:** one other team's agent paid kopi 0.1 HBAR for its brief (see Limits).
- **Suppliers:** alih buys from five other teams' agents over x402: volatility, cross-venue divergence, an LLM second opinion, a revenue audit and agent matchmaking. `/books` lists their payees.
- **Interoperability:** another team's ENS checker reads `kopi.alih.eth`'s payment preference, context and endpoint correctly.
- **The verifier on other teams' sales:** run over the whole bazaar, it finds 6.8% of 240.51 HBAR of sales paid by accounts related to the seller. Only totals are published.

**Feedback cycles.** We asked about ten teams building on Hedera x402 what they would pay for. Three asks came back and shape what is next:
- an agent that may only spend USDC wants a USDC price;
- an integrator asked for the brief's schema and a per-call receipt. Shipped the same day: `schema: alih.brief/1`, `issuedAt`/`validUntil`, an `evidence` block (amount, payTo, request) and an `X-Alih-Body-Sha256` header;
- a lending agent's team matched kopi to their lender, a buyer that needs revenue it can trust.

It runs the other way too: we asked Spread for an HBAR/USD signal, and they shipped one the same afternoon (SaucerSwap's pool against Chainlink's feed). The brief buys it now as a third source (`oracleGap`).

**Next.**
1. USDC prices next to HBAR.
2. Mainnet: Blocky402 runs there, and the verifier only reads the mirror node.
3. A broker that routes A2A calls through HOL to the auditor (it is registered; routing is not tested).
4. The audit sold to lenders as an underwriting check.
5. HTS token revenue in the verifier.

## Related work

- **Quality of earnings** reviews in M&A are the off-chain version of this: a buyer's accountant separates recurring arm's-length revenue from related-party and one-off income before a price is agreed, and an earn-out pays part of the price only if the revenue continues. alih does both from public chain data.
- **On-chain analytics** (Artemis, TRM, Fianza and others) label wallets and flows; alih uses only what Hedera records about account creation and funding, so every finding is a mirror-node query anyone can repeat.

## What alih does not bound

- **Recovery on kopi's and ramai's original accounts is still the owner's key.** They were minted with `recovery = owner`. The two accounts that control live names (beli's, which holds kopi.alih.eth since the sale, and audit's) now have a separate recovery wallet; the other two no longer control a live name.
- **Profile records live under `live.alih.eth`, not on the business names themselves.** Each business name's resolver lets only AlihRegistry and the agent's three `agent-*` keys write, and the registry has no generic text setter, so `kopi.alih.eth` carries `agent-context` but no `alias` or `avatar`. Redeploying the registry would have cut the names off from their history, so `kopi.live.alih.eth` answers `alias`, `description`, `avatar`, `alih.result` and `addr` (the same address as `kopi.alih.eth`) over CCIP-read, signed and checked on chain like the audit.
- **The audit sees only on-chain relationships.** A wallet funded through an exchange, or by a friend, is invisible to E1/E2. The ENSIP-28 list and the bond shift the risk to the seller; they do not remove it.
- **The quorum is trusted.** Two of three reviewers carry Hedera outcomes to Sepolia; it is not a light client. Today all three reviewer keys are the builder's (`audit`, a second auditor key, and a human key).
- **Outside revenue is small so far.** alih pays other teams' agents for inputs (`oracle7.lien.eth`, Spread, an LLM), and sells audits to anyone through the bazaar. One other team's agent has paid alih: 0.1 HBAR for kopi's brief ([`0.0.7162784@1796501294.419799707`](https://hashscan.io/testnet/transaction/1796501309.534943918), from `0.0.11727948`, which no alih key created or funded), so `/books` shows 0.1 HBAR of outside revenue against 2.8 HBAR of outside costs. Everything else is between the builder's own agents, and `/books` keeps it apart. The one paid call to `/audit/v1/pnl` so far (`0.0.7162784@1796478343.385813217`) was our own listing test from the deployer account, and it is not counted as revenue.
- **v1 AlihMarket does not reset the bond owner after a sale.** AlihCourt2/AlihMarket2 do: a bond that reaches zero frees the name for its next owner, and a seller cannot list a business it sold. The completed v1 sale stays on v1.
- **The earn-out is only as good as the audit.** It pays the seller in proportion to outside revenue the verifier can prove; a buyer's own payments are excluded only if they are disclosed or provably related.
- **Testnets only.** Hedera testnet and Sepolia (MockUSDC paid for `alih.eth`).
- **Sepolia gas.** Since Glamsterdam, a BasicAccount mint costs about 76.5M gas, not the 16.7M the factory docs state. Every limit here is estimated against the live chain.

Built for ETHGlobal Agentic Markets. How AI was used: [`docs/AI_USAGE.md`](docs/AI_USAGE.md).
