# AI usage

The idea, the mechanism (disclosure list + bond + audit + sale on audited revenue) and every design
decision in `PLAN.md` are the builder's. `PLAN.md`, `ANALISA.md` and `RESOURCES.md` were written
before the event with AI help for research (competitor checks, sponsor docs, live chain checks) and
are committed unchanged as planning artifacts.

Code was written with Claude Code (Claude Opus 5.5) working from `PLAN.md`, in small commits:

| Part | AI-assisted | Notes |
|---|---|---|
| `verifier/` | yes | E1/E2 rules from PLAN §4 (SPIKE-2). Hardened after automated security review (multi-payer, creation funders, fixpoint, fail-closed on hop limit, min(debit, received) credit) |
| `contracts/src/hedera/` | yes | AlihCourt, AlihMarket, Quorum; Foundry tests with an HSS stand-in; real HIP-1215 behaviour proven in SPIKE-5 |
| `agents/` | yes | x402 server/client adapted from the builder's earlier project Batas (ETHOnline 2026): facilitator setup, `wrapFetchWithPayment`, mirror retry pattern. Not copied wholesale |
| `agents/shared/kit.ts` | yes | Hedera Agent Kit 4.2 custom tools + AbstractPolicy + HcsAuditTrailHook |
| `contracts/src/sepolia/AlihRegistry.sol` | yes | ENSv2 integration; tested against a fork of the real Sepolia deployment, not mocks |
| `agents/shared/ens.ts`, `scripts/deploy-ens.ts` | yes | UniversalResolverV2 reads pinned to the registry's resolver (after automated security review) |
| `agents/shared/blox.ts`, `agents/owner.ts` | yes | Bloxchain flow adapted from the SDK's `provision-account.ts`; every owner action is signed by the human in Rabby |
| `agents/bridge.ts`, `agents/dashboard.ts`, `server.ts` | yes | quorum bridge (hardened after review: current-holder and filing-time checks), Vercel deploy, dashboard |
| README, SUBMISSION, FEEDBACK-bloxchain | yes | drafted by AI from the build log; numbers are checked by `verifier/readme.test.ts` |
| `/audit/v1/pnl`, oracle7 input in `agents/service.ts` | yes | paid audit route and the bought input (deadline, read budget and one-purchase-per-window added after automated security review) |
| `verifier/readme.chain.test.ts`, `docs/VIDEO.md`, `docs/logo.svg` | yes | every README link checked on chain; shot list and narration draft (narrated by the builder's own voice); logo |
| `video/` (Remotion), `/record`, `agents/a2a.test.ts`, `agents/blox-review.test.ts` | yes | video assembly fitted to the builder's own voice takes, captions from the script, zoom-and-box callouts; a teleprompter page that records each take in the browser; A2A endpoint and the broadcaster's meta-tx review, each with a test |

Changes from the plan made during the build, and why:
- Pyth Hermes needs a paid key since 26 Aug 2026 (401 on every call). The brief and all pricing use
  keyless Hedera sources instead: the network exchange rate (mirror node), SaucerSwap prices, and the
  SaucerSwap V2 pool TWAP (`observe`) as the manipulation-resistant reference.
- A HIP-1215 scheduled call is paid by the scheduling contract, so AlihMarket holds HBAR (SPIKE-5).
- The human co-signer step is performed by the human: the agent can only propose the schedule.
- The human performed every owner action with their own wallet (Rabby): minting the four Bloxchain
  accounts, signing their guard and role batches, and approving time-locked requests.
- Sepolia's gas repricing (Glamsterdam) required estimating every limit against the live chain; a
  probe account owned by the ops key measured the real cost before the human was asked to sign.
- The directory of other teams' agents was not built: no team opted in, and the plan forbids labelling
  anyone without consent. Instead the auditor is sold to anyone in the x402 bazaar, and kopi buys an
  input from another team's agent.
- On the last evening Claude Code wrote AlihLiveResolver, AlihTreasury and the owner-console steps for them; every on-chain change in those (registering live.alih.eth, the treasury guard and role batches, the recovery wallets) was signed by the human in Rabby.
- Testing the broadcaster's LLM reviewer for real on the last night showed it judged backwards without context: it vetoed an honest disclosure and passed a payment to an unknown address. The prompt now explains that a disclosure only lowers audited revenue; re-run, it passes the disclosure and vetoes both the payment and a disclosure removal. The deterministic rules and the treasury already refused that payment either way.
